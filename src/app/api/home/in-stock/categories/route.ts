import { logServerError } from "@/lib/server-log";
import { NextResponse } from "next/server";
import { getInStockCategories } from "@/lib/data";

export async function GET() {
  try {
    const categories = await getInStockCategories();
    return NextResponse.json(
      { ok: true, categories },
      { headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600" } },
    );
  } catch (error) {
    logServerError("home:in-stock-categories", error);
    return NextResponse.json({ ok: false, error: "Categories could not be loaded. Please try again." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}