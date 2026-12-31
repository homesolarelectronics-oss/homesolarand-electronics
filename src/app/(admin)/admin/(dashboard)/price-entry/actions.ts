"use server";

import { z } from "zod";
import { connectToDatabase } from "@/lib/mongodb";
import { Product } from "@/models/Product";
import { assertSameOrigin, requirePermission } from "@/lib/admin/auth";
import { recordAudit } from "@/lib/admin/audit";
import { actionError, actionOk, fieldErrorsFromZod, runAdminAction, type ActionResult } from "@/lib/admin/action-result";
import { revalidateStorefront } from "@/lib/admin/revalidate";
import { notifyLowStock } from "@/lib/orders/low-stock";
import { idSchema } from "@/schemas/common";

const updateSchema = z
  .object({
    id: idSchema,
    price: z
      .number()
      .min(0, "Price cannot be negative.")
      .max(100_000_000, "That price is too large.")
      .nullable()
      .optional(),
    stock: z
      .number()
      .int("Quantity must be a whole number.")
      .min(0, "Quantity cannot be negative.")
      .max(10_000_000, "That quantity is too large.")
      .optional(),
  })
  .refine((value) => value.price !== undefined || value.stock !== undefined, "Nothing to update.");

function statusFor(stock: number, threshold: number | null) {
  const limit = threshold ?? 5;
  if (stock <= 0) return "out_of_stock" as const;
  if (stock <= limit) return "low_stock" as const;
  return "in_stock" as const;
}

export async function updatePriceEntryAction(
  input: unknown,
): Promise<ActionResult<{ id: string; price: number | null; stock: number }>> {
  return runAdminAction(async () => {
    await assertSameOrigin();
    const session = await requirePermission("price_entry:write");
    const parsed = updateSchema.safeParse(input);
    if (!parsed.success) {
      return actionError("Check the price and quantity values.", fieldErrorsFromZod(parsed.error));
    }

    await connectToDatabase();
    const product = await Product.findById(parsed.data.id)
      .select("name slug price stock lowStockThreshold")
      .lean();
    if (!product) return actionError("Product not found.");

    const before = { price: product.price, stock: product.stock };
    const update: { price?: number | null; stock?: number; status?: string } = {};

    if (parsed.data.price !== undefined) {
      update.price = parsed.data.price;
    }
    if (parsed.data.stock !== undefined) {
      update.stock = parsed.data.stock;
      update.status = statusFor(parsed.data.stock, product.lowStockThreshold ?? null);
    }

    const updated = await Product.updateOne({ _id: product._id }, { $set: update });
    if (!updated.matchedCount) return actionError("Product not found.");

    if (parsed.data.stock !== undefined) {
      await notifyLowStock({
        productId: product._id,
        productName: product.name,
        sku: null,
        stock: parsed.data.stock,
        threshold: product.lowStockThreshold ?? 5,
      });
    }

    const changed: string[] = [];
    if (parsed.data.price !== undefined) changed.push("price");
    if (parsed.data.stock !== undefined) changed.push("quantity");

    await recordAudit({
      actor: session,
      action: "update",
      entity: "product",
      entityId: String(product._id),
      summary: `Updated ${changed.join(" and ")} for ${product.name}`,
      before,
      after: {
        price: parsed.data.price !== undefined ? parsed.data.price : product.price,
        stock: parsed.data.stock !== undefined ? parsed.data.stock : product.stock,
      },
    });

    revalidateStorefront(["products", `product-${product.slug}`, "homepage", "categories"]);

    return actionOk({
      id: String(product._id),
      price: parsed.data.price !== undefined ? parsed.data.price : product.price,
      stock: parsed.data.stock !== undefined ? parsed.data.stock : product.stock,
    });
  });
}

export async function deletePriceEntryProductAction(input: unknown): Promise<ActionResult<null>> {
  return runAdminAction(async () => {
    await assertSameOrigin();
    const session = await requirePermission("price_entry:write");
    const parsed = z.object({ id: idSchema }).safeParse(input);
    if (!parsed.success) return actionError("Invalid product.");

    await connectToDatabase();
    const product = await Product.findById(parsed.data.id).lean();
    if (!product) return actionError("Product not found.");

    await Product.deleteOne({ _id: product._id });

    await recordAudit({
      actor: session,
      action: "delete",
      entity: "product",
      entityId: parsed.data.id,
      summary: `Deleted product ${product.name} from the price entry panel`,
      before: {
        name: product.name,
        slug: product.slug,
        price: product.price,
        stock: product.stock,
      },
    });

    revalidateStorefront(["products", `product-${product.slug}`, "homepage", "categories"]);
    return actionOk(null);
  });
}
