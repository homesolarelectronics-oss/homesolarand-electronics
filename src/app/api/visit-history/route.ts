import { logServerError } from "@/lib/server-log";
import { NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";
import { z } from "zod";
import { connectToDatabase } from "@/lib/mongodb";
import { VisitHistory } from "@/models/VisitHistory";
import { ensureSessionId } from "@/lib/session";
import { checkRateLimit } from "@/lib/rate-limit";
import { sanitizePlainText } from "@/lib/sanitize";
import { apiError, zodDetails } from "@/lib/api";
import { hasValidOrigin } from "@/lib/request-security";

const MAX_PRODUCTS = 12;
const MAX_SEARCHES = 8;

const visitSchema = z
  .object({
    productId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid product id.").optional(),
    searchQuery: z.string().trim().max(200, "Search term is too long.").optional(),
  })
  .refine((value) => Boolean(value.productId || value.searchQuery));

export async function GET() {
  try {
    const sessionId = await ensureSessionId();
    if (!sessionId) return NextResponse.json({ ok: true, products: [], searches: [] });

    await connectToDatabase();
    const history = await VisitHistory.findOne({ sessionId }).lean();

    return NextResponse.json({
      ok: true,
      products: history?.productIds ?? [],
      searches: history?.searchQueries ?? [],
    });
  } catch (error) {
    logServerError("visit-history:get", error);
    return NextResponse.json({ ok: false, error: "Browsing history could not be loaded. Please try again." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!hasValidOrigin(request)) {
      return apiError("Cross-site request blocked.", 403);
    }

    const sessionId = await ensureSessionId();
    if (!sessionId) return NextResponse.json({ ok: false, error: "No session" }, { status: 400 });

    const body = await request.json().catch(() => null);
    const parsed = visitSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Invalid visit history entry.", 400, zodDetails(parsed.error));
    }

    const dnt = request.headers.get("dnt") === "1";
    const secGpc = request.headers.get("sec-gpc") === "1";
    if (dnt || secGpc) {
      return NextResponse.json({ ok: true, ignored: true });
    }

    if (!(await checkRateLimit(`visit:${sessionId}`, 60, 60 * 1000))) {
      return NextResponse.json({ ok: false, error: "Rate limit exceeded" }, { status: 429 });
    }

    const productId = parsed.data.productId;
    const searchQuery = parsed.data.searchQuery ? sanitizePlainText(parsed.data.searchQuery) : "";
    if (!productId && !searchQuery) {
      return NextResponse.json({ ok: false, error: "Nothing to record" }, { status: 400 });
    }

    await connectToDatabase();
    let history = await VisitHistory.findOne({ sessionId });
    if (!history) {
      history = await VisitHistory.create({ sessionId, productIds: [], searchQueries: [] });
    }

    if (productId) {
      const productObjId = new Types.ObjectId(productId);
      const idx = history.productIds.findIndex((id) => id.equals(productObjId));
      if (idx !== -1) history.productIds.splice(idx, 1);
      history.productIds.unshift(productObjId);
      if (history.productIds.length > MAX_PRODUCTS) history.productIds.pop();
    }

    if (searchQuery) {
      const idx = history.searchQueries.findIndex((q) => q.toLowerCase() === searchQuery.toLowerCase());
      if (idx !== -1) history.searchQueries.splice(idx, 1);
      history.searchQueries.unshift(searchQuery);
      if (history.searchQueries.length > MAX_SEARCHES) history.searchQueries.pop();
    }

    await history.save();

    return NextResponse.json({ ok: true });
  } catch (error) {
    logServerError("visit-history:create", error);
    return NextResponse.json({ ok: false, error: "Your visit could not be recorded. Please try again." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}

export async function DELETE() {
  try {
    const sessionId = await ensureSessionId();
    if (!sessionId) return NextResponse.json({ ok: true });

    await connectToDatabase();
    await VisitHistory.deleteOne({ sessionId });

    return NextResponse.json({ ok: true });
  } catch (error) {
    logServerError("visit-history:clear", error);
    return NextResponse.json({ ok: false, error: "Browsing history could not be cleared. Please try again." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
