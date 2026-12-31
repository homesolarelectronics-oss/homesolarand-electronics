import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { apiError, apiServerError, zodDetails } from "@/lib/api";
import { logServerError } from "@/lib/server-log";
import { subscribeToNewsletter } from "@/lib/store";
import { checkRateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/admin/auth";
import { hasValidOrigin } from "@/lib/request-security";

const newsletterSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(254),
});

export async function POST(request: NextRequest) {
  if (!hasValidOrigin(request)) {
    return apiError("Cross-site request blocked.", 403);
  }

  const body = await request.json().catch(() => null);
  const parsed = newsletterSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("Please enter a valid email address.", 422, zodDetails(parsed.error));
  }

  const ip = await getClientIp();
  const emailKey = parsed.data.email.toLowerCase();
  const [allowedByIp, allowedByEmail] = await Promise.all([
    checkRateLimit(`newsletter:ip:${ip}`, 5, 10 * 60 * 1000),
    checkRateLimit(`newsletter:email:${emailKey}`, 3, 60 * 60 * 1000),
  ]);
  if (!allowedByIp || !allowedByEmail) {
    return apiError("Too many subscription attempts. Please try again later.", 429);
  }

  try {
    await subscribeToNewsletter(parsed.data.email);
    return NextResponse.json({
      ok: true,
      message: "Thanks for subscribing! If this address was already on the list, you're all set.",
    });
  } catch (error) {
    logServerError("newsletter:subscribe", error);
    return apiServerError("We could not subscribe you right now. Please try again.");
  }
}
