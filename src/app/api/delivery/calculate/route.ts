import { logServerError } from "@/lib/server-log";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { calculateDelivery } from "@/lib/delivery";
import { checkRateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/admin/auth";
import { apiError, zodDetails } from "@/lib/api";
import { hasValidOrigin } from "@/lib/request-security";

const deliverySchema = z.object({
  district: z.string().trim().min(1).max(120),
  weightKg: z.number().finite().min(0).max(1_000_000),
  itemsValue: z.number().finite().min(0).max(1_000_000_000),
  isExpress: z.boolean().optional().default(false),
});

export async function POST(request: NextRequest) {
  try {
    if (!hasValidOrigin(request)) {
      return apiError("Cross-site request blocked.", 403);
    }

    const clientIp = await getClientIp();
    if (!(await checkRateLimit(`delivery:${clientIp}`, 30, 60 * 1000))) {
      return NextResponse.json({ ok: false, error: "Rate limit exceeded" }, { status: 429 });
    }

    const body = await request.json().catch(() => null);
    const parsed = deliverySchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Missing or invalid required fields: district, weightKg, itemsValue.", 400, zodDetails(parsed.error));
    }

    const result = calculateDelivery(parsed.data);

    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    logServerError("delivery:calculate", error);
    return NextResponse.json({ ok: false, error: "Delivery could not be calculated. Please try again." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
