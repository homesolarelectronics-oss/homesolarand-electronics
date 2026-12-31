"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { connectToDatabase } from "@/lib/mongodb";
import { Supplier } from "@/models/Supplier";
import { PurchaseOrder } from "@/models/PurchaseOrder";
import { Product } from "@/models/Product";
import { InventoryMovement } from "@/models/InventoryMovement";
import { assertSameOrigin, requirePermission } from "@/lib/admin/auth";
import { recordAudit } from "@/lib/admin/audit";
import {
  actionError,
  actionOk,
  fieldErrorsFromZod,
  runAdminAction,
  type ActionResult,
} from "@/lib/admin/action-result";
import { revalidateStorefront } from "@/lib/admin/revalidate";
import {
  purchaseOrderInputSchema,
  recordIdSchema,
  supplierInputSchema,
} from "@/schemas/purchasing";

function supplierPayload(data: ReturnType<typeof supplierInputSchema.parse>) {
  return {
    name: data.name,
    contactName: data.contactName,
    phone: data.phone,
    email: data.email,
    address: data.address,
    leadTimeDays: data.leadTimeDays,
    notes: data.notes,
    active: data.active,
  };
}

export async function saveSupplierAction(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAdminAction(async () => {
    await assertSameOrigin();
    const session = await requirePermission("inventory:write");
    const parsed = supplierInputSchema.safeParse(input);
    if (!parsed.success) {
      return actionError("Check the supplier fields.", fieldErrorsFromZod(parsed.error));
    }
    const data = parsed.data;
    await connectToDatabase();

    const duplicate = await Supplier.findOne({
      name: data.name,
      ...(data.id ? { _id: { $ne: data.id } } : {}),
    })
      .select("_id")
      .lean();
    if (duplicate) {
      return actionError("A supplier with that name already exists.", {
        name: "Supplier name already in use.",
      });
    }

    if (data.id) {
      const supplier = await Supplier.findById(data.id);
      if (!supplier) return actionError("Supplier not found.");
      const before = {
        name: supplier.name,
        contactName: supplier.contactName,
        phone: supplier.phone,
        active: supplier.active,
      };
      supplier.set(supplierPayload(data));
      await supplier.save();
      await recordAudit({
        actor: session,
        action: "update",
        entity: "supplier",
        entityId: String(supplier._id),
        summary: `Updated supplier ${supplier.name}`,
        before,
        after: supplierPayload(data),
      });
      revalidatePath("/admin/suppliers");
      revalidatePath(`/admin/suppliers/${String(supplier._id)}`);
      return actionOk({ id: String(supplier._id) });
    }

    const created = await Supplier.create(supplierPayload(data));
    await recordAudit({
      actor: session,
      action: "create",
      entity: "supplier",
      entityId: String(created._id),
      summary: `Created supplier ${created.name}`,
      after: supplierPayload(data),
    });
    revalidatePath("/admin/suppliers");
    return actionOk({ id: String(created._id) });
  });
}

export async function deleteSupplierAction(input: unknown): Promise<ActionResult<null>> {
  return runAdminAction(async () => {
    await assertSameOrigin();
    const session = await requirePermission("inventory:write");
    const parsed = recordIdSchema.safeParse(input);
    if (!parsed.success) return actionError("Invalid supplier.");

    await connectToDatabase();
    const supplier = await Supplier.findById(parsed.data.id);
    if (!supplier) return actionError("Supplier not found.");

    const orders = await PurchaseOrder.countDocuments({ supplierId: supplier._id });
    if (orders > 0) {
      return actionError(
        "This supplier has purchase orders. Keep it on file or archive it instead of deleting.",
      );
    }

    await supplier.deleteOne();
    await recordAudit({
      actor: session,
      action: "delete",
      entity: "supplier",
      entityId: String(supplier._id),
      summary: `Deleted supplier ${supplier.name}`,
      before: { name: supplier.name },
    });
    revalidatePath("/admin/suppliers");
    return actionOk(null);
  });
}

async function nextPurchaseOrderNumber(): Promise<string> {
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const suffix = randomBytes(2).toString("hex").toUpperCase();
    const orderNumber = `PO-${stamp}-${suffix}`;
    const exists = await PurchaseOrder.exists({ orderNumber });
    if (!exists) return orderNumber;
  }
  return `PO-${stamp}-${randomBytes(4).toString("hex").toUpperCase()}`;
}

export async function savePurchaseOrderAction(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAdminAction(async () => {
    await assertSameOrigin();
    const session = await requirePermission("inventory:write");
    const parsed = purchaseOrderInputSchema.safeParse(input);
    if (!parsed.success) {
      return actionError("Check the purchase order fields.", fieldErrorsFromZod(parsed.error));
    }
    const data = parsed.data;
    await connectToDatabase();

    const supplier = await Supplier.findById(data.supplierId).lean();
    if (!supplier) return actionError("Choose a supplier.", { supplierId: "Supplier not found." });

    const productIds = [...new Set(data.items.map((item) => item.productId))];
    const products = await Product.find({ _id: { $in: productIds } })
      .select("name sku costPrice")
      .lean();
    const productById = new Map(products.map((product) => [String(product._id), product]));
    if (products.length !== productIds.length) {
      return actionError("One of the selected products no longer exists.");
    }

    const items = data.items.map((item) => {
      const product = productById.get(item.productId)!;
      return {
        productId: product._id,
        name: product.name,
        sku: product.sku ?? "",
        quantity: item.quantity,
        unitCost: item.unitCost,
      };
    });
    // Merge duplicate product lines from the editor.
    const merged = new Map<string, (typeof items)[number]>();
    for (const item of items) {
      const key = String(item.productId);
      const existing = merged.get(key);
      if (existing) existing.quantity += item.quantity;
      else merged.set(key, { ...item });
    }
    const finalItems = [...merged.values()];
    const total =
      Math.round(finalItems.reduce((sum, item) => sum + item.quantity * item.unitCost, 0) * 100) / 100;
    const expectedAt = data.expectedAt ? new Date(data.expectedAt) : null;

    if (data.id) {
      const order = await PurchaseOrder.findById(data.id);
      if (!order) return actionError("Purchase order not found.");
      if (order.status !== "ordered") {
        return actionError("Only an open purchase order can be edited.");
      }
      const before = { supplierId: String(order.supplierId), total: order.total, items: order.items.length };
      order.set({
        supplierId: supplier._id,
        items: finalItems.map((item) => ({ ...item, receivedQuantity: 0 })),
        total,
        expectedAt,
        notes: data.notes,
      });
      await order.save();
      await recordAudit({
        actor: session,
        action: "update",
        entity: "purchase_order",
        entityId: String(order._id),
        summary: `Updated purchase order ${order.orderNumber}`,
        before,
        after: { supplierId: String(order.supplierId), total: order.total, items: order.items.length },
      });
      revalidatePath("/admin/purchase-orders");
      revalidatePath(`/admin/purchase-orders/${String(order._id)}`);
      return actionOk({ id: String(order._id) });
    }

    const orderNumber = await nextPurchaseOrderNumber();
    const created = await PurchaseOrder.create({
      orderNumber,
      supplierId: supplier._id,
      status: "ordered",
      items: finalItems.map((item) => ({ ...item, receivedQuantity: 0 })),
      total,
      expectedAt,
      notes: data.notes,
      createdBy: session.email,
      orderedAt: new Date(),
    });
    await recordAudit({
      actor: session,
      action: "create",
      entity: "purchase_order",
      entityId: String(created._id),
      summary: `Created purchase order ${orderNumber} for ${supplier.name}`,
      after: {
        supplierId: String(supplier._id),
        total,
        items: finalItems.length,
        expectedAt: expectedAt?.toISOString() ?? null,
      },
    });
    revalidatePath("/admin/purchase-orders");
    return actionOk({ id: String(created._id) });
  });
}

export async function receivePurchaseOrderAction(input: unknown): Promise<ActionResult<{ orderNumber: string }>> {
  return runAdminAction(async () => {
    await assertSameOrigin();
    const session = await requirePermission("inventory:write");
    const parsed = recordIdSchema.safeParse(input);
    if (!parsed.success) return actionError("Invalid purchase order.");

    await connectToDatabase();
    const now = new Date();
    // Atomically claim the order so two clicks can never add stock twice.
    const claimed = await PurchaseOrder.findOneAndUpdate(
      { _id: parsed.data.id, status: "ordered" },
      { $set: { status: "received", receivedAt: now } },
      { returnDocument: "after" },
    ).lean();
    if (!claimed) {
      const existing = await PurchaseOrder.findById(parsed.data.id).select("status").lean();
      if (!existing) return actionError("Purchase order not found.");
      return actionError(
        existing.status === "received"
          ? "This purchase order was already received."
          : "Only an open purchase order can be received.",
      );
    }

    const receivedUpdate: Record<string, number> = {};
    let receivedLines = 0;
    for (const [index, item] of claimed.items.entries()) {
      const quantity = Math.max(0, Math.trunc(item.quantity));
      receivedUpdate[`items.${index}.receivedQuantity`] = quantity;
      if (!quantity) continue;
      const product = await Product.findOneAndUpdate(
        { _id: item.productId },
        { $inc: { stock: quantity } },
        { returnDocument: "after" },
      )
        .select("stock")
        .lean();
      if (!product) continue;
      receivedLines += 1;
      await InventoryMovement.create({
        productId: item.productId,
        variantSku: null,
        delta: quantity,
        stockAfter: product.stock ?? 0,
        reason: "restock",
        note: `Received purchase order ${claimed.orderNumber}`,
        actorId: session.id,
        actorEmail: session.email,
      });
    }

    if (Object.keys(receivedUpdate).length) {
      await PurchaseOrder.updateOne({ _id: claimed._id }, { $set: receivedUpdate });
    }

    await recordAudit({
      actor: session,
      action: "update",
      entity: "purchase_order",
      entityId: String(claimed._id),
      summary: `Received purchase order ${claimed.orderNumber}`,
      after: { status: "received", lines: receivedLines, receivedAt: now.toISOString() },
    });

    revalidateStorefront(["products", "homepage", "categories"]);
    revalidatePath("/admin/purchase-orders");
    revalidatePath(`/admin/purchase-orders/${String(claimed._id)}`);
    revalidatePath("/admin/stock");
    revalidatePath("/admin/inventory");
    return actionOk({ orderNumber: claimed.orderNumber });
  });
}

export async function cancelPurchaseOrderAction(input: unknown): Promise<ActionResult<null>> {
  return runAdminAction(async () => {
    await assertSameOrigin();
    const session = await requirePermission("inventory:write");
    const parsed = recordIdSchema.safeParse(input);
    if (!parsed.success) return actionError("Invalid purchase order.");

    await connectToDatabase();
    const cancelled = await PurchaseOrder.findOneAndUpdate(
      { _id: parsed.data.id, status: "ordered" },
      { $set: { status: "cancelled", cancelledAt: new Date() } },
      { returnDocument: "after" },
    ).lean();
    if (!cancelled) return actionError("Only an open purchase order can be cancelled.");

    await recordAudit({
      actor: session,
      action: "update",
      entity: "purchase_order",
      entityId: String(cancelled._id),
      summary: `Cancelled purchase order ${cancelled.orderNumber}`,
      after: { status: "cancelled" },
    });
    revalidatePath("/admin/purchase-orders");
    revalidatePath(`/admin/purchase-orders/${String(cancelled._id)}`);
    return actionOk(null);
  });
}

export async function deletePurchaseOrderAction(input: unknown): Promise<ActionResult<null>> {
  return runAdminAction(async () => {
    await assertSameOrigin();
    const session = await requirePermission("inventory:write");
    const parsed = recordIdSchema.safeParse(input);
    if (!parsed.success) return actionError("Invalid purchase order.");

    await connectToDatabase();
    const order = await PurchaseOrder.findById(parsed.data.id);
    if (!order) return actionError("Purchase order not found.");
    if (order.status === "received") {
      return actionError("Received purchase orders are kept as stock history.");
    }
    await order.deleteOne();
    await recordAudit({
      actor: session,
      action: "delete",
      entity: "purchase_order",
      entityId: String(order._id),
      summary: `Deleted purchase order ${order.orderNumber}`,
      before: { orderNumber: order.orderNumber, status: order.status },
    });
    revalidatePath("/admin/purchase-orders");
    return actionOk(null);
  });
}
