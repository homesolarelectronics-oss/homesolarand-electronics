import { NextResponse, type NextRequest } from "next/server";
import { apiServerError } from "@/lib/api";
import { logServerError } from "@/lib/server-log";
import {
  getCategoryProductCount,
  getProductsByCategorySlug,
  searchProducts,
} from "@/lib/data";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const query = params.get("q")?.trim() ?? "";
    const category = params.get("category")?.trim() ?? "";
    const limit = clampNumber(params.get("limit"), 48, 1, 100);
    const page = clampNumber(params.get("page"), 1, 1, 1000);

    const cacheHeaders = { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" };

    if (category && !query) {
      // Paged straight from the database: a category shelf can carry thousands
      // of products, and the page loads them a page at a time.
      const [items, total] = await Promise.all([
        getProductsByCategorySlug(category, { page, limit }),
        getCategoryProductCount(category),
      ]);
      return NextResponse.json({ products: items, total, page, limit }, { headers: cacheHeaders });
    }

    let products = category
      ? await getProductsByCategorySlug(category)
      : await searchProducts(query);

    if (query && category) {
      const needle = query.toLowerCase();
      products = products.filter(
        (product) =>
          product.name.toLowerCase().includes(needle) ||
          product.description.toLowerCase().includes(needle) ||
          product.shortDescription.toLowerCase().includes(needle),
      );
    }

    const total = products.length;
    const start = (page - 1) * limit;
    const items = products.slice(start, start + limit);

    return NextResponse.json({ products: items, total, page, limit }, { headers: cacheHeaders });
  } catch (error) {
    logServerError("products:list", error);
    return apiServerError("Products could not be loaded. Please try again.");
  }
}

function clampNumber(value: string | null, fallback: number, min: number, max: number) {
  const parsed = Number.parseInt(value ?? "", 10);
  if (Number.isNaN(parsed)) return fallback;
  return Math.min(Math.max(parsed, min), max);
}
