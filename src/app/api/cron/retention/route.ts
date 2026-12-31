import { NextRequest, NextResponse } from "next/server";
import { computeRFMAndSegments, processRetentionTriggers, checkPriceDropAndBackInStock } from "@/lib/retention";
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
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type") ?? "all";

    const result: Record<string, unknown> = {};

    if (type === "rfm" || type === "all") {
      const rfm = await computeRFMAndSegments();
      result.rfm = rfm;
    }

    if (type === "triggers" || type === "all") {
      const triggers = await processRetentionTriggers();
      result.triggers = triggers;
    }

    if (type === "alerts" || type === "all") {
      const alerts = await checkPriceDropAndBackInStock();
      result.alerts = alerts;
    }

    return NextResponse.json({ ok: true, ...result }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    logServerError("cron:retention", error);
    return NextResponse.json({ ok: false, error: "Failed to process retention" }, { status: 500 });
  }
}