import "server-only";

import { safeEqual } from "@/lib/request-security";

/**
 * Shared bearer/header check for every `/api/cron/*` endpoint. Vercel Cron
 * sends `Authorization: Bearer <CRON_SECRET>`; manual runs may use
 * `x-cron-secret`. Both values are compared in constant time.
 */
export function isCronAuthorized(request: Request, secret: string): boolean {
  if (!secret) return false;
  const header = request.headers.get("authorization") ?? "";
  const bearer = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  const direct = request.headers.get("x-cron-secret") ?? "";
  return safeEqual(bearer, secret) || safeEqual(direct, secret);
}
