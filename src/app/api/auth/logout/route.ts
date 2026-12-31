import { clearSessionCookie } from "@/lib/auth/customer";
import { redirect } from "next/navigation";
import { hasValidOrigin } from "@/lib/request-security";
import { apiServerError } from "@/lib/api";
import { logServerError } from "@/lib/server-log";

export async function POST(request: Request) {
  if (!hasValidOrigin(request)) {
    return Response.json({ ok: false, error: "Cross-site request blocked." }, { status: 403 });
  }
  try {
    await clearSessionCookie();
  } catch (error) {
    logServerError("auth:logout", error);
    return apiServerError("You could not be signed out. Please try again.");
  }
  redirect("/login");
}
