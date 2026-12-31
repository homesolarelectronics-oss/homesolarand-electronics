import { logServerError } from "@/lib/server-log";
import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { BuyingGuide } from "@/models/BuyingGuide";

export async function GET() {
  try {
    await connectToDatabase();
    const guides = await BuyingGuide.find({ status: "published" })
      .sort({ featuredOrder: 1, createdAt: -1 })
      .select("title slug excerpt coverImage category tags featuredOrder publishedAt")
      .lean();

    return NextResponse.json(
      { ok: true, guides },
      { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900" } },
    );
  } catch (error) {
    logServerError("guides:list", error);
    return NextResponse.json({ ok: false, error: "Guides could not be loaded. Please try again." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}