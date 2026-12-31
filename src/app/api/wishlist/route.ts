import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { apiError, zodDetails } from "@/lib/api";
import { ensureSessionId } from "@/lib/session";
import { addToWishlist, getWishlist, removeFromWishlist } from "@/lib/store";
import { checkRateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/admin/auth";
import { hasValidOrigin } from "@/lib/request-security";
import { getCustomerSession } from "@/lib/auth/customer";
import type { WishlistOwner } from "@/lib/store";

const productIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid product id.");
const wishlistSchema = z.object({ productId: productIdSchema });

async function wishlistOwner(): Promise<WishlistOwner> {
  const customer = await getCustomerSession();
  if (customer) return { customerId: customer.id };
  return { sessionId: await ensureSessionId() };
}

async function guardMutation(request: Request) {
  if (!hasValidOrigin(request)) {
    return apiError("Cross-site request blocked.", 403);
  }
  const ip = await getClientIp();
  if (!(await checkRateLimit(`wishlist:${ip}`, 120, 60 * 1000))) {
    return apiError("Too many wishlist updates. Please try again shortly.", 429);
  }
  return null;
}

export async function GET() {
  const owner = await wishlistOwner();
  const wishlist = await getWishlist(owner);
  return NextResponse.json(wishlist, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const blocked = await guardMutation(request);
  if (blocked) return blocked;

  const body = await request.json().catch(() => null);
  const parsed = wishlistSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("Invalid wishlist request.", 422, zodDetails(parsed.error));
  }

  const owner = await wishlistOwner();
  const wishlist = await addToWishlist(owner, parsed.data.productId);
  if (!wishlist) return apiError("Product not found.", 404);

  return NextResponse.json(wishlist, { headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(request: NextRequest) {
  const blocked = await guardMutation(request);
  if (blocked) return blocked;

  const productId = request.nextUrl.searchParams.get("productId") ?? "";
  if (!productIdSchema.safeParse(productId).success) {
    return apiError("A valid productId query parameter is required.", 400);
  }

  const owner = await wishlistOwner();
  const wishlist = await removeFromWishlist(owner, productId);
  return NextResponse.json(wishlist, { headers: { "Cache-Control": "no-store" } });
}
