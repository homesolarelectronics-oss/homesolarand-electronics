import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { apiError, zodDetails } from "@/lib/api";
import { ensureSessionId } from "@/lib/session";
import { applyCartCoupon, linkCartToCustomer, removeCartCoupon } from "@/lib/store";
import { getCustomerSession } from "@/lib/auth/customer";
import { checkRateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/admin/auth";
import { hasValidOrigin } from "@/lib/request-security";

const couponSchema = z.object({
  code: z.string().trim().min(2).max(40),
});

async function guard(request: Request) {
  if (!hasValidOrigin(request)) {
    return apiError("Cross-site request blocked.", 403);
  }
  const ip = await getClientIp();
  if (!(await checkRateLimit(`coupon:${ip}`, 30, 60 * 1000))) {
    return apiError("Too many coupon attempts. Please try again shortly.", 429);
  }
  return null;
}

export async function POST(request: Request) {
  const blocked = await guard(request);
  if (blocked) return blocked;

  const body = await request.json().catch(() => null);
  const parsed = couponSchema.safeParse(body);
  if (!parsed.success) return apiError("Enter a valid coupon code.", 422, zodDetails(parsed.error));

  const sessionId = await ensureSessionId();
  const customer = await getCustomerSession();
  if (customer) await linkCartToCustomer(sessionId, customer.id);
  const result = await applyCartCoupon(sessionId, parsed.data.code);
  if (!result.ok) return apiError(result.error, 422);
  return NextResponse.json(result.cart, { headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(request: NextRequest) {
  const blocked = await guard(request);
  if (blocked) return blocked;

  const sessionId = await ensureSessionId();
  const customer = await getCustomerSession();
  if (customer) await linkCartToCustomer(sessionId, customer.id);
  const cart = await removeCartCoupon(sessionId);
  return NextResponse.json(cart, { headers: { "Cache-Control": "no-store" } });
}
