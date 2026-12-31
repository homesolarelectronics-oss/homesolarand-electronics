import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { apiError, apiServerError, zodDetails } from "@/lib/api";
import { logServerError } from "@/lib/server-log";
import { ensureSessionId } from "@/lib/session";
import { addToWishlist, getWishlist, removeFromWishlist } from "@/lib/store";
import { checkRateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/admin/auth";
import { hasValidOrigin } from "@/lib/request-security";

const productIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid product id.");
const wishlistSchema = z.object({ productId: productIdSchema });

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
  try {
    const sessionId = await ensureSessionId();
    const wishlist = await getWishlist(sessionId);
    return NextResponse.json(wishlist, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    logServerError("wishlist:get", error);
    return apiServerError("Your wishlist could not be loaded. Please try again.");
  }
}

export async function POST(request: NextRequest) {
  const blocked = await guardMutation(request);
  if (blocked) return blocked;

  const body = await request.json().catch(() => null);
  const parsed = wishlistSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("Invalid wishlist request.", 422, zodDetails(parsed.error));
  }

  try {
    const sessionId = await ensureSessionId();
    const wishlist = await addToWishlist(sessionId, parsed.data.productId);
    if (!wishlist) return apiError("Product not found.", 404);

    return NextResponse.json(wishlist, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    logServerError("wishlist:add", error);
    return apiServerError("Your wishlist could not be updated. Please try again.");
  }
}

export async function DELETE(request: NextRequest) {
  const blocked = await guardMutation(request);
  if (blocked) return blocked;

  const productId = request.nextUrl.searchParams.get("productId") ?? "";
  if (!productIdSchema.safeParse(productId).success) {
    return apiError("A valid productId query parameter is required.", 400);
  }

  try {
    const sessionId = await ensureSessionId();
    const wishlist = await removeFromWishlist(sessionId, productId);
    return NextResponse.json(wishlist, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    logServerError("wishlist:remove", error);
    return apiServerError("Your wishlist could not be updated. Please try again.");
  }
}
