import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Constant-time string comparison for secrets and signatures. Hashing both
 * inputs first means the comparison time does not depend on the secret length.
 */
export function safeEqual(left: string, right: string): boolean {
  if (!left || !right) return false;
  const leftHash = createHash("sha256").update(left).digest();
  const rightHash = createHash("sha256").update(right).digest();
  return timingSafeEqual(leftHash, rightHash);
}

/**
 * Verifies the browser Origin against the request Host. When `requireOrigin`
 * is false a missing Origin header is allowed (useful for non-browser clients
 * and same-origin GETs); any present Origin must still match the Host.
 */
export function hasValidOrigin(
  request: Request,
  options: { requireOrigin?: boolean } = {},
): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return !options.requireOrigin;

  const forwardedHost = request.headers.get("x-forwarded-host");
  const host = (forwardedHost ?? request.headers.get("host"))?.split(",")[0]?.trim().toLowerCase();
  if (!host) return false;

  try {
    return new URL(origin).host.toLowerCase() === host;
  } catch {
    return false;
  }
}

export function isValidObjectId(value: unknown): value is string {
  return typeof value === "string" && /^[a-f\d]{24}$/i.test(value);
}

export function isHexToken(value: unknown, length: number): value is string {
  return typeof value === "string" && new RegExp(`^[a-f0-9]{${length}}$`, "i").test(value);
}
