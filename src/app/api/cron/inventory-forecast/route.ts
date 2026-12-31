import { NextRequest, NextResponse } from "next/server";
import { computeInventoryForecasts } from "@/lib/inventory-forecast";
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
    const result = await computeInventoryForecasts();
    return NextResponse.json({ ok: true, ...result }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    logServerError("cron:inventory-forecast", error);
    return NextResponse.json({ ok: false, error: "Failed to compute inventory forecasts" }, { status: 500 });
  }
}