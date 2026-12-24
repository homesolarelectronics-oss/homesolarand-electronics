import { clearSessionCookie } from "@/lib/auth/customer";
import { redirect } from "next/navigation";
import { hasValidOrigin } from "@/lib/request-security";

export async function POST(request: Request) {
  if (!hasValidOrigin(request)) {
    return new Response(JSON.stringify({ ok: false, error: "Cross-site request blocked." }), {
      status: 403,
      headers: { "Content-Type": "application/json" },
    });
  }
  await clearSessionCookie();
  redirect("/login");
}
