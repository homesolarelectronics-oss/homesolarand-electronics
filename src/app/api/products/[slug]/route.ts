import { NextResponse } from "next/server";
import { apiServerError } from "@/lib/api";
import { logServerError } from "@/lib/server-log";
import { getProductBySlugOrId } from "@/lib/data";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    const product = await getProductBySlugOrId(slug);

    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    return NextResponse.json(
      { product },
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } },
    );
  } catch (error) {
    logServerError("products:detail", error);
    return apiServerError("This product could not be loaded. Please try again.");
  }
}
