import { logServerError } from "@/lib/server-log";
import { NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";
import { z } from "zod";
import { connectToDatabase } from "@/lib/mongodb";
import { ProductQuestion } from "@/models/ProductQuestion";
import { getAdminSession } from "@/lib/admin/auth";
import { can } from "@/lib/admin/permissions";
import { sanitizePlainText } from "@/lib/sanitize";
import { apiError, zodDetails } from "@/lib/api";
import { hasValidOrigin } from "@/lib/request-security";

const updateSchema = z
  .object({
    status: z.enum(["pending", "published", "rejected"]).optional(),
    answer: z
      .string()
      .trim()
      .min(1, "Answer cannot be empty.")
      .max(2000, "Answer is too long.")
      .transform(sanitizePlainText)
      .refine((value) => value.length >= 1, "Answer cannot be empty.")
      .optional(),
  })
  .refine((value) => value.status !== undefined || value.answer !== undefined, {
    message: "Provide a status or an answer.",
  });

async function requireModerator(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) return { error: NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 }) };
  if (!can(session.role, "reviews:write") && !can(session.role, "products:write")) {
    return { error: NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 }) };
  }
  if (!hasValidOrigin(request, { requireOrigin: true })) {
    return { error: NextResponse.json({ ok: false, error: "Cross-site request blocked." }, { status: 403 }) };
  }
  return { session };
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    if (!Types.ObjectId.isValid(id)) {
      return NextResponse.json({ ok: false, error: "Invalid question ID" }, { status: 400 });
    }

    const auth = await requireModerator(request);
    if (auth.error) return auth.error;

    const body = await request.json().catch(() => null);
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Check the update and try again.", 422, zodDetails(parsed.error));
    }

    const update: Record<string, unknown> = {};
    if (parsed.data.status) update.status = parsed.data.status;
    if (parsed.data.answer !== undefined) {
      update.answer = parsed.data.answer;
      update.answeredAt = new Date();
      update.answeredBy = auth.session.email;
    }

    await connectToDatabase();
    const question = await ProductQuestion.findByIdAndUpdate(id, { $set: update }, { returnDocument: "after" }).lean();
    if (!question) {
      return NextResponse.json({ ok: false, error: "Question not found" }, { status: 404 });
    }

    return NextResponse.json({
      ok: true,
      question: {
        id: String(question._id),
        productId: String(question.productId),
        question: question.question,
        answer: question.answer ?? null,
        status: question.status,
        askedAt: question.askedAt,
        answeredAt: question.answeredAt ?? null,
        answeredBy: question.answeredBy ?? null,
      },
    });
  } catch (error) {
    logServerError("products:qa-update", error);
    return NextResponse.json({ ok: false, error: "The question could not be updated. Please try again." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    if (!Types.ObjectId.isValid(id)) {
      return NextResponse.json({ ok: false, error: "Invalid question ID" }, { status: 400 });
    }

    const auth = await requireModerator(request);
    if (auth.error) return auth.error;

    await connectToDatabase();
    const deleted = await ProductQuestion.findByIdAndDelete(id).lean();
    if (!deleted) {
      return NextResponse.json({ ok: false, error: "Question not found" }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    logServerError("products:qa-delete", error);
    return NextResponse.json({ ok: false, error: "The question could not be deleted. Please try again." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
