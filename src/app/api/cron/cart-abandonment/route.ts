import { NextRequest, NextResponse } from "next/server";
import { detectAbandonedCarts, processAbandonmentMessages } from "@/lib/cart-abandonment";
import { getWhatsAppConfig } from "@/lib/whatsapp/config";
import { isCronAuthorized } from "@/lib/cron-auth";
import { logServerError } from "@/lib/server-log";

export async function GET(request: NextRequest) {
  const config = getWhatsAppConfig();
  if (!config.cronSecret) {
    return NextResponse.json({ ok: false, error: "CRON_SECRET is not configured" }, { status: 503 });
  }
  if (!isCronAuthorized(request, config.cronSecret)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const detected = await detectAbandonedCarts();
    const { sent, errors } = await processAbandonmentMessages();

    return NextResponse.json({ ok: true, detected, sent, errors }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    logServerError("cron:cart-abandonment", error);
    return NextResponse.json({ ok: false, error: "Failed to process cart abandonment" }, { status: 500 });
  }
}