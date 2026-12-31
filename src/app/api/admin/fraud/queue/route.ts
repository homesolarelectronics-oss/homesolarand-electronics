import { logServerError } from "@/lib/server-log";
import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { getFraudReviewQueue, reviewFraudScore } from "@/lib/fraud";
import { getAdminSession } from "@/lib/admin/auth";
import { can } from "@/lib/admin/permissions";
import { Types } from "mongoose";
import { z } from "zod";
import { apiError, zodDetails } from "@/lib/api";
import { hasValidOrigin } from "@/lib/request-security";

const reviewSchema = z.object({
  orderId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid order id."),
  decision: z.enum(["approve", "reject"]),
  note: z.string().trim().max(1000).optional(),
});

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  if (!can(session.role, "orders:read")) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  try {
    await connectToDatabase();
    const queue = await getFraudReviewQueue();
    return NextResponse.json({ ok: true, queue });
  } catch (error) {
    logServerError("admin:fraud-queue", error);
    return NextResponse.json({ ok: false, error: "The fraud queue could not be loaded. Please try again." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}

export async function POST(request: NextRequest) {
  if (!hasValidOrigin(request, { requireOrigin: true })) {
    return NextResponse.json({ ok: false, error: "Cross-site request blocked." }, { status: 403 });
  }

  const session = await getAdminSession();
  if (!session) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  if (!can(session.role, "orders:write")) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const body = await request.json().catch(() => null);
  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("Invalid fraud review request.", 400, zodDetails(parsed.error));
  }

  try {
    await connectToDatabase();
    await reviewFraudScore(
      new Types.ObjectId(parsed.data.orderId),
      new Types.ObjectId(session.id),
      parsed.data.decision,
      parsed.data.note,
    );

    return NextResponse.json({ ok: true });
  } catch (error) {
    logServerError("admin:fraud-review", error);
    return NextResponse.json({ ok: false, error: "The review could not be saved. Please try again." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
