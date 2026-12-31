"use server";

import { revalidatePath } from "next/cache";
import { Types, type HydratedDocument } from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import { Product, type ProductDocument } from "@/models/Product";
import { InventoryMovement } from "@/models/InventoryMovement";
import { assertSameOrigin, requirePermission } from "@/lib/admin/auth";
import { recordAudit } from "@/lib/admin/audit";
import { actionError, actionOk, fieldErrorsFromZod, runAdminAction, type ActionResult } from "@/lib/admin/action-result";
import { revalidateStorefront } from "@/lib/admin/revalidate";
import { notifyLowStock } from "@/lib/orders/low-stock";
import { stockLevelFor, type StockBulkAction, type StockRow } from "@/lib/admin/stock";
import {
  ensureStockFallbackCategory,
  findStockCategoryById,
  generateStockSku,
  loadStockCategoryMap,
  resolveStockCategoryByText,
  stockRowFromProduct,
  uniqueStockSlug,
  type StockCategoryLite,
  type StockProductSource,
} from "@/lib/admin/stock-server";
import {
  stockBulkSchema,
  stockDeleteSchema,
  stockImportSchema,
  stockItemCreateSchema,
  stockItemUpdateSchema,
} from "@/schemas/stock";

type StockProductDoc = HydratedDocument<ProductDocument>;

function rowFrom(product: StockProductDoc | ProductDocument, category: StockCategoryLite) {
  return stockRowFromProduct(product as unknown as StockProductSource, category);
}

function revalidateStock(slug?: string) {
  revalidateStorefront(
    slug
      ? ["products", `product-${slug}`, "homepage", "categories"]
      : ["products", "homepage", "categories"],
  );
  revalidatePath("/admin/stock");
  revalidatePath("/admin/inventory");
}

async function recordStockMovement(input: {
  productId: Types.ObjectId;
  delta: number;
  stockAfter: number;
  note: string;
  actorId: string;
  actorEmail: string;
}) {
  if (!input.delta) return;
  await InventoryMovement.create({
    productId: input.productId,
    variantSku: null,
    delta: input.delta,
    stockAfter: input.stockAfter,
    reason: input.delta > 0 ? "restock" : "correction",
    note: input.note,
    actorId: input.actorId,
    actorEmail: input.actorEmail,
  });
}

async function createStockProduct(
  data: {
    sku: string;
    name: string;
    publishStatus: "draft" | "active" | "archived";
    stock: number;
    unit: string;
    lowStockThreshold: number | null;
    costPrice: number | null;
    price: number | null;
    supplier: string;
    location: string;
    note: string;
  },
  category: StockCategoryLite,
): Promise<StockProductDoc> {
  const sku = data.sku.trim() || (await generateStockSku());
  const slug = await uniqueStockSlug(data.name);
  const now = new Date();
  const created = await Product.create({
    name: data.name,
    slug,
    slugHistory: [],
    publishStatus: data.publishStatus,
    archivedAt: data.publishStatus === "archived" ? now : null,
    tags: [],
    seoTitle: "",
    seoDescription: "",
    noindex: data.publishStatus !== "active",
    brand: "",
    gtin: "",
    mpn: "",
    lowStockThreshold: data.lowStockThreshold,
    description: `Stock item: ${data.name}.`,
    shortDescription: `Stock item: ${data.name}.`.slice(0, 400),
    price: data.price,
    compareAtPrice: null,
    priceMax: null,
    image: "",
    gallery: [],
    category: new Types.ObjectId(category.id),
    badge: null,
    stock: data.stock,
    status: stockLevelFor(data.stock, data.lowStockThreshold),
    images: [],
    options: { colors: [], sizes: [] },
    variants: [],
    detailsIntro: "",
    features: [],
    detailBanner: null,
    shippingReturns: "",
    sizeGuide: null,
    relatedProductIds: [],
    cardTitle: null,
    cardSubtitle: null,
    specs: [],
    highlights: [],
    featuredOrder: null,
    bestSellerOrder: null,
    campaignIds: [],
    sku,
    costPrice: data.costPrice,
    unit: data.unit,
    supplier: data.supplier,
    location: data.location,
    stockNote: data.note,
  });
  return created as StockProductDoc;
}

export async function createStockItemAction(input: unknown): Promise<ActionResult<StockRow>> {
  return runAdminAction(async () => {
    await assertSameOrigin();
    const session = await requirePermission("stock:write");
    const parsed = stockItemCreateSchema.safeParse(input);
    if (!parsed.success) return actionError("Check the item fields.", fieldErrorsFromZod(parsed.error));
    const data = parsed.data;

    await connectToDatabase();
    let category: StockCategoryLite | null = null;
    if (data.categoryId) {
      category = await findStockCategoryById(data.categoryId);
      if (!category) return actionError("Choose a valid category.", { categoryId: "Category not found." });
    } else {
      category = await ensureStockFallbackCategory();
    }

    const product = await createStockProduct(data, category);
    await recordStockMovement({
      productId: product._id as Types.ObjectId,
      delta: product.stock,
      stockAfter: product.stock,
      note: "Initial stock in stock register",
      actorId: session.id,
      actorEmail: session.email,
    });

    await recordAudit({
      actor: session,
      action: "create",
      entity: "stock",
      entityId: String(product._id),
      summary: `Added stock item ${product.name}`,
      after: {
        name: product.name,
        sku: product.sku,
        stock: product.stock,
        publishStatus: product.publishStatus,
        category: category.name,
      },
    });

    revalidateStock(product.slug);
    return actionOk(rowFrom(product, category));
  });
}

export async function updateStockItemAction(input: unknown): Promise<ActionResult<StockRow>> {
  return runAdminAction(async () => {
    await assertSameOrigin();
    const session = await requirePermission("stock:write");
    const parsed = stockItemUpdateSchema.safeParse(input);
    if (!parsed.success) return actionError("Check the item fields.", fieldErrorsFromZod(parsed.error));
    const data = parsed.data;

    await connectToDatabase();
    const product = await Product.findById(data.id);
    if (!product) return actionError("Stock item not found.");

    let category: StockCategoryLite | null = null;
    if (data.categoryId) {
      category = await findStockCategoryById(data.categoryId);
      if (!category) return actionError("Choose a valid category.", { categoryId: "Category not found." });
    } else {
      category =
        (await findStockCategoryById(String(product.category))) ?? (await ensureStockFallbackCategory());
    }

    const before = {
      name: product.name,
      sku: product.sku ?? "",
      category: String(product.category),
      publishStatus: product.publishStatus,
      stock: product.stock,
      lowStockThreshold: product.lowStockThreshold ?? null,
      costPrice: product.costPrice ?? null,
      price: product.price ?? null,
      unit: product.unit ?? "pcs",
      supplier: product.supplier ?? "",
      location: product.location ?? "",
      stockNote: product.stockNote ?? "",
    };
    const previousStock = product.stock;

    product.name = data.name;
    product.sku = data.sku;
    product.category = new Types.ObjectId(category.id);
    if (product.publishStatus !== data.publishStatus) {
      product.noindex = data.publishStatus !== "active";
    }
    product.publishStatus = data.publishStatus;
    product.archivedAt = data.publishStatus === "archived" ? (product.archivedAt ?? new Date()) : null;
    product.stock = data.stock;
    product.lowStockThreshold = data.lowStockThreshold;
    product.status = stockLevelFor(data.stock, data.lowStockThreshold);
    product.costPrice = data.costPrice;
    product.price = data.price;
    product.unit = data.unit;
    product.supplier = data.supplier;
    product.location = data.location;
    product.stockNote = data.note;
    await product.save();

    const delta = product.stock - previousStock;
    if (delta !== 0) {
      await recordStockMovement({
        productId: product._id as Types.ObjectId,
        delta,
        stockAfter: product.stock,
        note: "Updated in stock register",
        actorId: session.id,
        actorEmail: session.email,
      });
    }

    await notifyLowStock({
      productId: product._id,
      productName: product.name,
      sku: product.sku,
      stock: product.stock,
      threshold: product.lowStockThreshold ?? 5,
    });

    await recordAudit({
      actor: session,
      action: "update",
      entity: "stock",
      entityId: String(product._id),
      summary: `Updated stock item ${product.name}`,
      before,
      after: {
        name: product.name,
        sku: product.sku,
        category: category.name,
        publishStatus: product.publishStatus,
        stock: product.stock,
        lowStockThreshold: product.lowStockThreshold ?? null,
        costPrice: product.costPrice ?? null,
        price: product.price ?? null,
        unit: product.unit,
        supplier: product.supplier,
        location: product.location,
        stockNote: product.stockNote,
      },
    });

    revalidateStock(product.slug);
    return actionOk(rowFrom(product, category));
  });
}

export async function deleteStockItemAction(input: unknown): Promise<ActionResult<null>> {
  return runAdminAction(async () => {
    await assertSameOrigin();
    const session = await requirePermission("stock:write");
    const parsed = stockDeleteSchema.safeParse(input);
    if (!parsed.success) return actionError("Invalid stock item.");

    await connectToDatabase();
    const product = await Product.findById(parsed.data.id);
    if (!product) return actionError("Stock item not found.");

    await product.deleteOne();
    await InventoryMovement.deleteMany({ productId: product._id });

    await recordAudit({
      actor: session,
      action: "delete",
      entity: "stock",
      entityId: String(product._id),
      summary: `Deleted stock item ${product.name}`,
      before: {
        name: product.name,
        sku: product.sku ?? "",
        stock: product.stock,
        publishStatus: product.publishStatus,
      },
    });

    revalidateStock(product.slug);
    return actionOk(null);
  });
}

export async function bulkStockAction(
  input: unknown,
): Promise<ActionResult<{ action: StockBulkAction; rows: StockRow[]; deleted: number }>> {
  return runAdminAction<{ action: StockBulkAction; rows: StockRow[]; deleted: number }>(async () => {
    await assertSameOrigin();
    const session = await requirePermission("stock:write");
    const parsed = stockBulkSchema.safeParse(input);
    if (!parsed.success) return actionError("Select stock items and an action.", fieldErrorsFromZod(parsed.error));
    const { ids, action } = parsed.data;

    await connectToDatabase();
    const products = await Product.find({ _id: { $in: ids } });
    if (!products.length) return actionError("No matching stock items were found.");

    if (action === "delete") {
      const productIds = products.map((product) => product._id);
      await Product.deleteMany({ _id: { $in: productIds } });
      await InventoryMovement.deleteMany({ productId: { $in: productIds } });
      await recordAudit({
        actor: session,
        action: "delete",
        entity: "stock",
        entityId: null,
        summary: `Deleted ${products.length} stock item${products.length === 1 ? "" : "s"}`,
        before: { items: products.map((product) => ({ id: String(product._id), name: product.name })) },
      });
      revalidateStock();
      return actionOk({ action, rows: [], deleted: products.length });
    }

    const now = new Date();
    for (const product of products) {
      const nextStatus =
        action === "publish" ? "active" : action === "archive" ? "archived" : "draft";
      if (product.publishStatus !== nextStatus) {
        product.noindex = nextStatus !== "active";
      }
      product.publishStatus = nextStatus;
      if (nextStatus === "archived") {
        product.archivedAt = product.archivedAt ?? now;
      } else {
        // draft and restore both return an item to the stock-only state.
        product.archivedAt = null;
      }
      await product.save();
    }

    const categoryMap = await loadStockCategoryMap([
      ...new Set(products.map((product) => String(product.category))),
    ]);
    const rows: StockRow[] = [];
    const slugs = new Set<string>();
    for (const product of products) {
      slugs.add(product.slug);
      let category = categoryMap.get(String(product.category));
      if (!category) category = (await findStockCategoryById(String(product.category))) ?? undefined;
      rows.push(rowFrom(product, category ?? { id: String(product.category), name: "Uncategorised", slug: "" }));
    }

    const labels: Record<Exclude<StockBulkAction, "delete">, string> = {
      publish: "Published",
      draft: "Moved to stock only",
      archive: "Archived",
      restore: "Restored to stock only",
    };
    await recordAudit({
      actor: session,
      action: action === "archive" ? "archive" : action === "restore" ? "restore" : "update",
      entity: "stock",
      entityId: null,
      summary: `${labels[action]} ${products.length} stock item${products.length === 1 ? "" : "s"}`,
      before: { ids },
      after: { ids, action },
    });

    revalidateStorefront([
      "products",
      ...Array.from(slugs).map((slug) => `product-${slug}` as const),
      "homepage",
      "categories",
    ]);
    revalidatePath("/admin/stock");
    revalidatePath("/admin/inventory");
    return actionOk({ action, rows, deleted: 0 });
  });
}

export async function importStockItemsAction(
  input: unknown,
): Promise<ActionResult<{ created: number; updated: number; errors: string[]; rows: StockRow[] }>> {
  return runAdminAction(async () => {
    await assertSameOrigin();
    const session = await requirePermission("stock:write");
    const parsed = stockImportSchema.safeParse(input);
    if (!parsed.success) return actionError("Check the import rows.", fieldErrorsFromZod(parsed.error));
    const importRows = parsed.data.rows;

    await connectToDatabase();
    const ids = Array.from(new Set(importRows.flatMap((row) => (row.id ? [row.id] : []))));
    const skus = Array.from(new Set(importRows.map((row) => row.sku.trim()).filter(Boolean)));

    const [productsById, productsBySku, categoryMap, fallbackCategory] = await Promise.all([
      ids.length ? Product.find({ _id: { $in: ids } }) : Promise.resolve([] as StockProductDoc[]),
      skus.length ? Product.find({ sku: { $in: skus } }) : Promise.resolve([] as StockProductDoc[]),
      loadStockCategoryMap(),
      ensureStockFallbackCategory(),
    ]);

    const mapById = new Map<string, StockProductDoc>(
      (productsById as StockProductDoc[]).map((product) => [String(product._id), product]),
    );
    const mapBySku = new Map<string, StockProductDoc>(
      (productsBySku as StockProductDoc[]).map((product) => [product.sku ?? "", product]),
    );
    categoryMap.set(fallbackCategory.id, fallbackCategory);

    const errors: string[] = [];
    const changed: Array<{ product: StockProductDoc; category: StockCategoryLite }> = [];
    const touchedSlugs = new Set<string>();
    let created = 0;
    let updated = 0;

    for (let index = 0; index < importRows.length; index += 1) {
      const row = importRows[index];
      const line = index + 2;
      let existing: StockProductDoc | undefined;
      if (row.id) existing = mapById.get(row.id);
      if (!existing && row.sku.trim()) existing = mapBySku.get(row.sku.trim());

      let category: StockCategoryLite | null = null;
      if (row.category.trim()) {
        category = await resolveStockCategoryByText(row.category);
        if (!category) {
          errors.push(`Line ${line}: category "${row.category}" was not found.`);
          continue;
        }
      } else if (existing) {
        const existingCategoryId = String(existing.category);
        category =
          categoryMap.get(existingCategoryId) ??
          (await findStockCategoryById(existingCategoryId)) ??
          fallbackCategory;
      } else {
        category = fallbackCategory;
      }
      categoryMap.set(category.id, category);

      try {
        if (existing) {
          const previousStock = existing.stock;
          existing.name = row.name;
          existing.sku = row.sku.trim() || existing.sku || (await generateStockSku());
          existing.category = new Types.ObjectId(category.id);
          if (row.publishStatus !== undefined) {
            const currentStatus = existing.publishStatus ?? "active";
            if (currentStatus !== row.publishStatus) {
              existing.noindex = row.publishStatus !== "active";
            }
            existing.publishStatus = row.publishStatus;
            existing.archivedAt =
              row.publishStatus === "archived" ? (existing.archivedAt ?? new Date()) : null;
          }
          if (row.stock !== undefined) existing.stock = row.stock;
          if (row.lowStockThreshold !== undefined) existing.lowStockThreshold = row.lowStockThreshold;
          existing.status = stockLevelFor(existing.stock, existing.lowStockThreshold ?? null);
          if (row.costPrice !== undefined) existing.costPrice = row.costPrice;
          if (row.price !== undefined) existing.price = row.price;
          if (row.unit !== undefined && row.unit.trim()) existing.unit = row.unit.trim();
          if (row.supplier !== undefined) existing.supplier = row.supplier;
          if (row.location !== undefined) existing.location = row.location;
          if (row.note !== undefined) existing.stockNote = row.note;
          await existing.save();

          const delta = existing.stock - previousStock;
          if (delta !== 0) {
            await recordStockMovement({
              productId: existing._id as Types.ObjectId,
              delta,
              stockAfter: existing.stock,
              note: "Imported via stock register",
              actorId: session.id,
              actorEmail: session.email,
            });
            await notifyLowStock({
              productId: existing._id as Types.ObjectId,
              productName: existing.name,
              sku: existing.sku,
              stock: existing.stock,
              threshold: existing.lowStockThreshold ?? 5,
            });
          }
          changed.push({ product: existing, category });
          touchedSlugs.add(existing.slug);
          updated += 1;
        } else {
          const product = await createStockProduct(
            {
              sku: row.sku,
              name: row.name,
              publishStatus: row.publishStatus ?? "draft",
              stock: row.stock ?? 0,
              unit: row.unit?.trim() || "pcs",
              lowStockThreshold: row.lowStockThreshold ?? null,
              costPrice: row.costPrice ?? null,
              price: row.price ?? null,
              supplier: row.supplier ?? "",
              location: row.location ?? "",
              note: row.note ?? "",
            },
            category,
          );
          await recordStockMovement({
            productId: product._id as Types.ObjectId,
            delta: product.stock,
            stockAfter: product.stock,
            note: "Initial stock imported via stock register",
            actorId: session.id,
            actorEmail: session.email,
          });
          changed.push({ product, category });
          touchedSlugs.add(product.slug);
          created += 1;
        }
      } catch (error) {
        errors.push(`Line ${line}: ${error instanceof Error ? error.message : "could not be imported."}`);
      }
    }

    if (created || updated) {
      await recordAudit({
        actor: session,
        action: "create",
        entity: "stock",
        entityId: null,
        summary: `Imported stock register: ${created} created, ${updated} updated`,
        after: { created, updated },
      });
      revalidateStorefront([
        "products",
        ...Array.from(touchedSlugs).map((slug) => `product-${slug}` as const),
        "homepage",
        "categories",
      ]);
      revalidatePath("/admin/stock");
      revalidatePath("/admin/inventory");
    }

    return actionOk({
      created,
      updated,
      errors: errors.slice(0, 100),
      rows: changed.map(({ product, category }) => rowFrom(product, category)),
    });
  });
}
