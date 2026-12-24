import { NextRequest, NextResponse } from "next/server";
import { computeRelatedProducts } from "@/lib/related-products";
import { getWhatsAppConfig } from "@/lib/whatsapp/config";
import { isCronAuthorized } from "@/lib/cron-auth";

export async function GET(request: NextRequest) {
  const config = getWhatsAppConfig();
  if (!config.cronSecret) {
    return NextResponse.json({ ok: false, error: "CRON_SECRET is not configured" }, { status: 503 });
  }
  if (!isCronAuthorized(request, config.cronSecret)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await computeRelatedProducts();
    return NextResponse.json({ ok: true, ...result }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Related products cron failed:", error);
    return NextResponse.json({ ok: false, error: "Failed to compute related products" }, { status: 500 });
  }
}