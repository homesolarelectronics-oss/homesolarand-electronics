import { logServerError } from "@/lib/server-log";
import { NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";
import { z } from "zod";
import { connectToDatabase } from "@/lib/mongodb";
import { Event } from "@/models/Event";
import { SessionEvent } from "@/models/SessionEvent";
import { SessionProfile } from "@/models/SessionProfile";
import { checkRateLimit } from "@/lib/rate-limit";
import { cookies } from "next/headers";
import { getCustomerSession } from "@/lib/auth/customer";
import { getClientIp } from "@/lib/admin/auth";
import { apiError, zodDetails } from "@/lib/api";
import { hasValidOrigin, isHexToken } from "@/lib/request-security";

const EVENT_TYPES = ["view", "search", "cart_add", "cart_remove", "wishlist", "purchase", "click"] as const;
type EventType = (typeof EVENT_TYPES)[number];

const EVENT_WEIGHTS: Record<EventType, number> = {
  view: 1,
  search: 2,
  cart_add: 3,
  cart_remove: 0,
  wishlist: 2,
  purchase: 5,
  click: 1,
};

const MAX_EVENTS_PER_BATCH = 50;
const MAX_EVENT_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_FUTURE_SKEW_MS = 5 * 60 * 1000;

const objectIdPattern = /^[a-f\d]{24}$/i;
const anonIdPattern = /^[a-f\d]{32}$/i;

const eventSchema = z.object({
  type: z.enum(EVENT_TYPES),
  productId: z.string().regex(objectIdPattern).nullable().optional(),
  query: z.string().trim().max(200).nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  anonId: z.string().regex(anonIdPattern).nullable().optional(),
  timestamp: z.number().finite().optional(),
});

const bodySchema = z.object({
  events: z.array(eventSchema).min(1).max(MAX_EVENTS_PER_BATCH),
});

function sanitizeMetadata(metadata: Record<string, unknown> | undefined): Record<string, unknown> {
  if (!metadata) return {};
  const clean: Record<string, unknown> = {};
  let count = 0;
  for (const [key, value] of Object.entries(metadata)) {
    if (count >= 20) break;
    if (!/^[a-zA-Z0-9_.-]{1,40}$/.test(key)) continue;
    if (value === null || typeof value === "boolean") {
      clean[key] = value;
    } else if (typeof value === "number" && Number.isFinite(value)) {
      clean[key] = value;
    } else if (typeof value === "string") {
      clean[key] = value.slice(0, 200);
    } else if (Array.isArray(value)) {
      clean[key] = value
        .filter((entry) => typeof entry === "string" || typeof entry === "number" || typeof entry === "boolean")
        .slice(0, 10)
        .map((entry) => (typeof entry === "string" ? entry.slice(0, 100) : entry));
    } else {
      continue;
    }
    count += 1;
  }
  return clean;
}

function safeTimestamp(timestamp: number | undefined): Date {
  const now = Date.now();
  if (timestamp === undefined) return new Date(now);
  if (timestamp < now - MAX_EVENT_AGE_MS || timestamp > now + MAX_FUTURE_SKEW_MS) {
    return new Date(now);
  }
  return new Date(timestamp);
}

export async function POST(request: NextRequest) {
  try {
    if (!hasValidOrigin(request)) {
      return apiError("Cross-site request blocked.", 403);
    }

    const body = await request.json().catch(() => null);
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Invalid events payload.", 422, zodDetails(parsed.error));
    }

    const session = await getCustomerSession();
    const userId = session?.id ?? null;

    const cookieStore = await cookies();
    const rawCookie = cookieStore.get("hs_anon_id")?.value;
    const cookieAnonId = isHexToken(rawCookie, 32) ? rawCookie : null;

    const firstPayloadAnonId = parsed.data.events.find((event) => event.anonId)?.anonId ?? null;
    const sessionId = userId ?? cookieAnonId ?? firstPayloadAnonId;
    if (!sessionId) {
      return NextResponse.json({ ok: false, error: "Missing anonymous session." }, { status: 400 });
    }

    const ip = await getClientIp();
    const [allowedByIdentity, allowedByIp] = await Promise.all([
      checkRateLimit(`events:${userId ?? sessionId}`, 100, 60 * 1000),
      checkRateLimit(`events:ip:${ip}`, 300, 60 * 1000),
    ]);
    if (!allowedByIdentity || !allowedByIp) {
      return NextResponse.json({ ok: false, error: "Rate limit exceeded" }, { status: 429 });
    }

    await connectToDatabase();

    const validEvents = parsed.data.events.map((event) => ({
      sessionId,
      type: event.type,
      productId: event.productId ? new Types.ObjectId(event.productId) : null,
      query: event.query?.trim() || null,
      metadata: sanitizeMetadata(event.metadata),
      createdAt: safeTimestamp(event.timestamp),
    }));

    const userObjectId = userId && Types.ObjectId.isValid(userId) ? new Types.ObjectId(userId) : null;

    await Promise.all([
      SessionEvent.insertMany(validEvents, { ordered: false }),
      // Event is the analytics collection read by trending, search insights,
      // retention and the personalisation pipeline.
      Event.insertMany(
        validEvents.map((event) => ({
          userId: userObjectId,
          anonId: userObjectId ? null : sessionId,
          type: event.type,
          productId: event.productId,
          query: event.query,
          metadata: event.metadata,
          createdAt: event.createdAt,
        })),
        { ordered: false },
      ),
    ]);

    // Update session profile with weighted interests.
    await updateSessionProfile(sessionId, validEvents);

    return NextResponse.json({ ok: true, received: validEvents.length });
  } catch (error) {
    logServerError("events:create", error);
    return NextResponse.json({ ok: false, error: "Activity could not be recorded. Please try again." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}

async function updateSessionProfile(sessionId: string, events: Array<{
  type: EventType;
  productId?: Types.ObjectId | null;
}>) {
  if (!sessionId) return;

  const productIds = events
    .filter((event) => event.productId)
    .map((event) => event.productId!.toString());

  if (productIds.length === 0) return;

  const { Product } = await import("@/models/Product");
  const products = await Product.find({ _id: { $in: productIds } }).select("_id category").lean();
  const categoryScores = new Map<string, number>();
  const productCategories = new Map(products.map((product) => [product._id.toString(), product.category]));

  for (const event of events) {
    if (!event.productId) continue;
    const category = productCategories.get(event.productId.toString());
    if (!category) continue;
    const catId = category.toString();
    const weight = EVENT_WEIGHTS[event.type] ?? 1;
    categoryScores.set(catId, (categoryScores.get(catId) ?? 0) + weight);
  }

  if (categoryScores.size === 0) return;

  await SessionProfile.findOneAndUpdate(
    { sessionId },
    {
      // Scores live under the `interests` map keyed by category id.
      $inc: Object.fromEntries(
        [...categoryScores].map(([categoryId, score]) => [`interests.${categoryId}`, score]),
      ),
      $set: { lastUpdated: new Date() },
    },
    { upsert: true, returnDocument: "after" },
  );
}
