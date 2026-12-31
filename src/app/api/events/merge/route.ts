import { logServerError } from "@/lib/server-log";
import { NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";
import { z } from "zod";
import { connectToDatabase } from "@/lib/mongodb";
import { Event } from "@/models/Event";
import { SessionEvent } from "@/models/SessionEvent";
import { checkRateLimit } from "@/lib/rate-limit";
import { getCustomerSession } from "@/lib/auth/customer";
import { getClientIp } from "@/lib/admin/auth";
import { apiError, zodDetails } from "@/lib/api";

const mergeSchema = z.object({
  anonId: z.string().regex(/^[a-f\d]{32}$/i, "Invalid anonymous session id."),
});

export async function POST(request: NextRequest) {
  try {
    const session = await getCustomerSession();
    if (!session) {
      return NextResponse.json({ ok: false, error: "Sign in to merge browsing history." }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const parsed = mergeSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Invalid merge request.", 422, zodDetails(parsed.error));
    }

    const ip = await getClientIp();
    const [allowedByUser, allowedByIp] = await Promise.all([
      checkRateLimit(`merge:user:${session.id}`, 20, 60 * 1000),
      checkRateLimit(`merge:ip:${ip}`, 60, 60 * 1000),
    ]);
    if (!allowedByUser || !allowedByIp) {
      return NextResponse.json({ ok: false, error: "Rate limit exceeded" }, { status: 429 });
    }

    await connectToDatabase();
    const userId = new Types.ObjectId(session.id);
    const [events, sessionEvents] = await Promise.all([
      Event.updateMany(
        { anonId: parsed.data.anonId, userId: null },
        { $set: { userId, anonId: null } },
      ),
      SessionEvent.updateMany(
        { sessionId: parsed.data.anonId },
        { $set: { sessionId: session.id } },
      ),
    ]);

    return NextResponse.json({
      ok: true,
      modified: events.modifiedCount + sessionEvents.modifiedCount,
    });
  } catch (error) {
    logServerError("events:merge", error);
    return NextResponse.json({ ok: false, error: "Browsing history could not be merged. Please try again." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
