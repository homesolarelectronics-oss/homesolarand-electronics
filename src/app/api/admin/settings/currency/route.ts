import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin/auth";
import { can } from "@/lib/admin/permissions";
import { getSetting } from "@/lib/admin/settings";
import { resolveStoreCurrency } from "@/lib/calculator";

/**
 * Exposes the store currency to admin screens that render money on the client.
 * Every amount the app persists is denominated in this currency, so the values
 * are never converted.
 */
export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  if (!can(session.role, "reports:read")) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const general = await getSetting("general");
  return NextResponse.json({
    currency: resolveStoreCurrency(general.currency),
    currencySymbol: general.currencySymbol || "FRw",
  });
}
