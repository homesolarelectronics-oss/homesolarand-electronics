import { NextRequest, NextResponse } from "next/server";
import { computeTrendingScores } from "@/lib/trending";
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
    const result = await computeTrendingScores();
    return NextResponse.json({ ok: true, ...result }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    logServerError("cron:trending", error);
    return NextResponse.json({ ok: false, error: "Failed to compute trending" }, { status: 500 });
  }
}