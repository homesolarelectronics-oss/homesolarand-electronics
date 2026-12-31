import "server-only";

import { Types } from "mongoose";
import { Category } from "@/models/Category";
import { Product } from "@/models/Product";
import type { StockPublishStatus, StockRow } from "@/lib/admin/stock";

export type StockCategoryLite = {
  id: string;
  name: string;
  slug: string;
};

export type StockProductSource = {
  _id: unknown;
  name: string;
  slug: string;
  sku?: string | null;
  category?: unknown;
  publishStatus?: string | null;
  stock?: number | null;
  unit?: string | null;
  lowStockThreshold?: number | null;
  costPrice?: number | null;
  price?: number | null;
  supplier?: string | null;
  location?: string | null;
  stockNote?: string | null;
  image?: string | null;
  images?: Array<{ src?: string | null }> | null;
  updatedAt?: Date | string | null;
};

const STOCK_FALLBACK_SLUG = "uncategorised-stock";

function normalizePublishStatus(value: string | null | undefined): StockPublishStatus {
  if (value === "active" || value === "archived" || value === "draft") return value;
  // Legacy products saved before publishStatus existed have no field; the rest
  // of the app treats them as active, so the register must too.
  return "active";
}

function categoryFromDocument(value: unknown): StockCategoryLite | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as { _id?: unknown; name?: unknown; slug?: unknown };
  if (!candidate._id || typeof candidate.name !== "string") return null;
  return { id: String(candidate._id), name: candidate.name, slug: String(candidate.slug ?? "") };
}

export function stockRowFromProduct(
  product: StockProductSource,
  categoryOverride?: StockCategoryLite | null,
): StockRow {
  const populated = categoryFromDocument(product.category);
  const category = categoryOverride ?? populated;
  const categoryId = category?.id ?? (product.category ? String(product.category) : "");
  const updatedAt =
    product.updatedAt instanceof Date
      ? product.updatedAt.toISOString()
      : typeof product.updatedAt === "string" && product.updatedAt
        ? product.updatedAt
        : new Date().toISOString();

  return {
    id: String(product._id),
    sku: product.sku ?? "",
    name: product.name,
    slug: product.slug,
    image:
      (typeof product.image === "string" && product.image) ||
      product.images?.find((image) => typeof image?.src === "string" && image.src)?.src ||
      "",
    categoryId,
    categoryName: category?.name ?? "Uncategorised",
    publishStatus: normalizePublishStatus(product.publishStatus),
    stock: product.stock ?? 0,
    unit: product.unit || "pcs",
    lowStockThreshold: product.lowStockThreshold ?? null,
    costPrice: product.costPrice ?? null,
    price: product.price ?? null,
    supplier: product.supplier ?? "",
    location: product.location ?? "",
    note: product.stockNote ?? "",
    updatedAt,
  };
}

function toCategoryLite(category: { _id: unknown; name: string; slug: string }): StockCategoryLite {
  return { id: String(category._id), name: category.name, slug: category.slug };
}

export async function findStockCategoryById(id: string | null | undefined): Promise<StockCategoryLite | null> {
  if (!id || !/^[a-f\d]{24}$/i.test(id)) return null;
  const category = await Category.findById(id).select("name slug").lean();
  return category ? toCategoryLite(category) : null;
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Matches an imported category cell by record ID, slug or exact name. */
export async function resolveStockCategoryByText(text: string): Promise<StockCategoryLite | null> {
  const value = text.trim();
  if (!value) return null;
  if (/^[a-f\d]{24}$/i.test(value)) {
    const byId = await findStockCategoryById(value);
    if (byId) return byId;
  }
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const category = await Category.findOne({
    $or: [
      ...(slug ? [{ slug }] : []),
      { name: new RegExp(`^${escapeRegex(value)}$`, "i") },
    ],
  })
    .select("name slug")
    .lean();
  return category ? toCategoryLite(category) : null;
}

export async function ensureStockFallbackCategory(): Promise<StockCategoryLite> {
  const existing = await Category.findOne({ slug: STOCK_FALLBACK_SLUG }).select("name slug").lean();
  if (existing) return toCategoryLite(existing);

  const sample = await Category.findOne({ image: { $exists: true, $nin: ["", null] } })
    .sort({ order: 1 })
    .select("image")
    .lean();

  try {
    const created = await Category.create({
      name: "Uncategorised stock",
      slug: STOCK_FALLBACK_SLUG,
      slugHistory: [],
      description: "Items tracked in the stock register that are not yet assigned to a catalogue category.",
      image: sample?.image || "/logo/image-coming-soon-placeholder.webp",
      bannerImage: "",
      showOnHome: false,
      order: 999,
      active: false,
      seoTitle: "",
      seoDescription: "",
      noindex: true,
      googleProductCategory: "",
      parent: null,
      archivedAt: null,
    });
    return toCategoryLite({ _id: created._id, name: created.name, slug: created.slug });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) {
      const raced = await Category.findOne({ slug: STOCK_FALLBACK_SLUG }).select("name slug").lean();
      if (raced) return toCategoryLite(raced);
    }
    throw error;
  }
}

export async function loadStockCategoryMap(ids?: string[]): Promise<Map<string, StockCategoryLite>> {
  const filter =
    ids && ids.length
      ? { _id: { $in: ids.filter((id) => /^[a-f\d]{24}$/i.test(id)).map((id) => new Types.ObjectId(id)) } }
      : {};
  const categories = await Category.find(filter).select("name slug").lean();
  return new Map(categories.map((category) => [String(category._id), toCategoryLite(category)]));
}

export function stockSlugBase(name: string) {
  const slug = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90);
  const base = slug || "stock-item";
  return base.length < 2 ? `${base}-item` : base;
}

export async function uniqueStockSlug(name: string, excludeId?: string | null) {
  const base = stockSlugBase(name);
  let slug = base;
  for (let attempt = 2; ; attempt += 1) {
    const filter: Record<string, unknown> = { slug };
    if (excludeId && /^[a-f\d]{24}$/i.test(excludeId)) filter._id = { $ne: new Types.ObjectId(excludeId) };
    const exists = await Product.exists(filter);
    if (!exists) return slug;
    slug = `${base}-${attempt}`.slice(0, 120);
  }
}

export async function generateStockSku() {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const suffix = Math.random().toString(36).slice(2, 5).toUpperCase();
    const candidate = `STK-${Date.now().toString(36).toUpperCase().slice(-5)}${suffix}`;
    if (!(await Product.exists({ sku: candidate }))) return candidate;
  }
  return `STK-${Date.now()}`;
}
