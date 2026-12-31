import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { apiError, zodDetails } from "@/lib/api";
import { ensureSessionId } from "@/lib/session";
import { CartStockError, addToCart, getCart, linkCartToCustomer, removeCartItem, updateCartItem } from "@/lib/store";
import { getCustomerSession } from "@/lib/auth/customer";
import { checkRateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/admin/auth";
import { hasValidOrigin } from "@/lib/request-security";

const productIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid product id.");

const addSchema = z.object({
  productId: productIdSchema,
  variantSku: z.string().min(1).max(80).optional(),
  quantity: z.coerce.number().int().min(1).max(99).default(1),
});

const updateSchema = z.object({
  productId: productIdSchema,
  variantSku: z.string().min(1).max(80).optional(),
  quantity: z.coerce.number().int().min(0).max(99),
});

async function linkCurrentCustomer(sessionId: string) {
  const customer = await getCustomerSession();
  if (customer) await linkCartToCustomer(sessionId, customer.id);
}

async function guardMutation(request: Request) {
  if (!hasValidOrigin(request)) {
    return apiError("Cross-site request blocked.", 403);
  }
  const ip = await getClientIp();
  if (!(await checkRateLimit(`cart:${ip}`, 120, 60 * 1000))) {
    return apiError("Too many cart updates. Please try again shortly.", 429);
  }
  return null;
}

export async function GET(request: NextRequest) {
  const sessionId = await ensureSessionId();
  await linkCurrentCustomer(sessionId);
  const rawDistrict = request.nextUrl.searchParams.get("district")?.trim() || null;
  const rawProvince = request.nextUrl.searchParams.get("province")?.trim() || null;
  const district = rawDistrict ? rawDistrict.slice(0, 120) : null;
  const province = rawProvince ? rawProvince.slice(0, 120) : null;
  const ebm = request.nextUrl.searchParams.get("ebm") === "1";
  const cart = await getCart(
    sessionId,
    district ? { district, province, ebm } : { ebm },
  );
  return NextResponse.json(cart, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const blocked = await guardMutation(request);
  if (blocked) return blocked;

  const body = await request.json().catch(() => null);
  const parsed = addSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("Invalid cart request.", 422, zodDetails(parsed.error));
  }

  const sessionId = await ensureSessionId();
  await linkCurrentCustomer(sessionId);
  try {
    const cart = await addToCart(
      sessionId,
      parsed.data.productId,
      parsed.data.quantity,
      parsed.data.variantSku,
    );
    if (!cart) return apiError("Product or variant not found.", 404);
    return NextResponse.json(cart, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof CartStockError) {
      return apiError(error.message, 409, { available: error.available });
    }
    throw error;
  }
}

export async function PATCH(request: NextRequest) {
  const blocked = await guardMutation(request);
  if (blocked) return blocked;

  const body = await request.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("Invalid cart update.", 422, zodDetails(parsed.error));
  }

  const sessionId = await ensureSessionId();
  await linkCurrentCustomer(sessionId);
  try {
    const cart = await updateCartItem(
      sessionId,
      parsed.data.productId,
      parsed.data.quantity,
      parsed.data.variantSku,
    );
    return NextResponse.json(cart, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof CartStockError) {
      return apiError(error.message, 409, { available: error.available });
    }
    throw error;
  }
}

export async function DELETE(request: NextRequest) {
  const blocked = await guardMutation(request);
  if (blocked) return blocked;

  const productId = request.nextUrl.searchParams.get("productId") ?? "";
  if (!productIdSchema.safeParse(productId).success) {
    return apiError("A valid productId query parameter is required.", 400);
  }
  const variantSku = request.nextUrl.searchParams.get("variantSku")?.slice(0, 80) || undefined;

  const sessionId = await ensureSessionId();
  await linkCurrentCustomer(sessionId);
  const cart = await removeCartItem(sessionId, productId, variantSku);
  return NextResponse.json(cart, { headers: { "Cache-Control": "no-store" } });
}
