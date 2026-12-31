import { logServerError } from "@/lib/server-log";
import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { BuyingGuide } from "@/models/BuyingGuide";
import { sanitizeRichText } from "@/lib/sanitize";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    await connectToDatabase();

    const guide = await BuyingGuide.findOne({ slug, status: "published" }).lean();
    if (!guide) {
      return NextResponse.json({ ok: false, error: "Guide not found" }, { status: 404 });
    }

    const { content, ...rest } = guide;
    return NextResponse.json(
      { ok: true, guide: { ...rest, content: sanitizeRichText(content ?? "") } },
      { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900" } },
    );
  } catch (error) {
    logServerError("guides:detail", error);
    return NextResponse.json({ ok: false, error: "The guide could not be loaded. Please try again." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}