import { logServerError } from "@/lib/server-log";
import { NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";
import { z } from "zod";
import { connectToDatabase } from "@/lib/mongodb";
import { ProductQuestion } from "@/models/ProductQuestion";
import { Product } from "@/models/Product";
import { getCustomerSession } from "@/lib/auth/customer";
import { getClientIp } from "@/lib/admin/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { sanitizePlainText } from "@/lib/sanitize";
import { apiError, zodDetails } from "@/lib/api";
import { hasValidOrigin } from "@/lib/request-security";

const askSchema = z.object({
  question: z
    .string()
    .trim()
    .min(10, "Question must be at least 10 characters")
    .max(1000, "Question is too long")
    .transform(sanitizePlainText)
    .refine((value) => value.length >= 10, "Question must be at least 10 characters"),
});

function parsePositiveInt(value: string | null, fallback: number, min: number, max: number) {
  const parsed = Number.parseInt(value ?? "", 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

// Public Q&A is always read as published-only. Moderation endpoints live in
// /api/products/qa/[id] and require an authenticated admin.
export async function GET(request: NextRequest) {
  try {
    await connectToDatabase();

    const productId = request.nextUrl.searchParams.get("productId");
    if (!productId || !Types.ObjectId.isValid(productId)) {
      return NextResponse.json({ ok: false, error: "Invalid product ID" }, { status: 400 });
    }

    const page = parsePositiveInt(request.nextUrl.searchParams.get("page"), 1, 1, 10_000);
    const limit = parsePositiveInt(request.nextUrl.searchParams.get("limit"), 10, 1, 50);

    const query = {
      productId: new Types.ObjectId(productId),
      status: "published" as const,
    };

    const [questions, total] = await Promise.all([
      ProductQuestion.find(query)
        .select("question answer status askedAt answeredAt helpfulCount customerId")
        .sort({ askedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      ProductQuestion.countDocuments(query),
    ]);

    return NextResponse.json({
      ok: true,
      questions: questions.map((question) => ({
        id: String(question._id),
        question: question.question,
        answer: question.answer ?? null,
        status: question.status,
        askedAt: question.askedAt,
        answeredAt: question.answeredAt ?? null,
        helpfulCount: question.helpfulCount ?? 0,
        hasCustomer: Boolean(question.customerId),
      })),
      total,
      page,
      limit,
    });
  } catch (error) {
    logServerError("products:qa-list", error);
    return NextResponse.json({ ok: false, error: "Questions could not be loaded. Please try again." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!hasValidOrigin(request)) {
      return NextResponse.json({ ok: false, error: "Cross-site request blocked." }, { status: 403 });
    }

    const session = await getCustomerSession();
    if (!session) {
      return NextResponse.json({ ok: false, error: "Please log in to ask a question." }, { status: 401 });
    }

    const productId = request.nextUrl.searchParams.get("productId");
    if (!productId || !Types.ObjectId.isValid(productId)) {
      return NextResponse.json({ ok: false, error: "Invalid product ID" }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    const parsed = askSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Check your question and try again.", 422, zodDetails(parsed.error));
    }

    const ip = await getClientIp();
    const [allowedByUser, allowedByIp] = await Promise.all([
      checkRateLimit(`qa:user:${session.id}`, 10, 10 * 60 * 1000),
      checkRateLimit(`qa:ip:${ip}`, 20, 10 * 60 * 1000),
    ]);
    if (!allowedByUser || !allowedByIp) {
      return NextResponse.json({ ok: false, error: "Too many questions submitted. Please try again later." }, { status: 429 });
    }

    await connectToDatabase();
    const product = await Product.exists({ _id: new Types.ObjectId(productId), publishStatus: "active" });
    if (!product) {
      return NextResponse.json({ ok: false, error: "Product not found" }, { status: 404 });
    }

    const settings = await import("@/lib/admin/settings").then((m) => m.getSetting("personalization"));
    const autoPublish = settings?.questions?.autoPublish ?? false;

    const q = await ProductQuestion.create({
      productId: new Types.ObjectId(productId),
      customerId: new Types.ObjectId(session.id),
      question: parsed.data.question,
      status: autoPublish ? "published" : "pending",
      askedAt: new Date(),
    });

    return NextResponse.json(
      {
        ok: true,
        question: {
          id: q._id.toString(),
          question: q.question,
          status: q.status,
          askedAt: q.askedAt,
          hasCustomer: true,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    logServerError("products:qa-create", error);
    return NextResponse.json({ ok: false, error: "Your question could not be submitted. Please try again." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
