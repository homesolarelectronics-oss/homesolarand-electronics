import { NextResponse, type NextRequest } from "next/server";
import { createAdminToken, verifyAdminToken } from "@/lib/admin/token";
import { guardStorefrontSlug } from "@/lib/seo/storefront-guard";

const COOKIE_NAME = "homesolar_admin";
const PROMO_SLOT_COOKIE = "homesolar_promo_slot";
const PUBLIC_PATHS = ["/admin/login", "/admin/forgot-password", "/admin/reset-password"];
const CORS_METHODS = "GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS";
const CORS_HEADERS = "Content-Type,Authorization,X-Requested-With,Accept";

function canonicalHost() {
  try {
    return new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000");
  } catch {
    return null;
  }
}

/** Explicit origin allowlist: same host, the canonical site origin, and any
 * operator-configured ALLOWED_ORIGINS. Never returns "*". */
function resolveCorsOrigin(request: NextRequest): string | null {
  const origin = request.headers.get("origin");
  if (!origin) return null;
  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;

  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = (forwardedHost ?? request.headers.get("host"))?.toLowerCase();
  const sameHost = Boolean(host && parsed.host.toLowerCase() === host);
  if (sameHost) {
    if (parsed.protocol === "https:" || process.env.NODE_ENV !== "production" || parsed.hostname === "localhost") {
      return parsed.origin;
    }
  }

  const allowed = new Set<string>();
  const addOrigin = (value: string) => {
    try {
      const candidate = new URL(value);
      if (candidate.protocol === "https:" || candidate.protocol === "http:") {
        allowed.add(candidate.origin);
      }
    } catch {
      // Invalid entries are ignored rather than widening the allowlist.
    }
  };
  for (const entry of (process.env.ALLOWED_ORIGINS ?? "").split(",")) {
    const trimmed = entry.trim();
    if (trimmed && trimmed !== "*") addOrigin(trimmed);
  }
  const canonicalRaw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (canonicalRaw) addOrigin(canonicalRaw);
  return allowed.has(parsed.origin) ? parsed.origin : null;
}

function withCorsHeaders(response: NextResponse, request: NextRequest, allowedOrigin: string | null): NextResponse {
  if (!request.nextUrl.pathname.startsWith("/api/")) return response;
  if (request.headers.get("origin")) {
    response.headers.append("Vary", "Origin");
  }
  if (allowedOrigin) {
    response.headers.set("Access-Control-Allow-Origin", allowedOrigin);
    response.headers.set("Access-Control-Allow-Credentials", "true");
  }
  return response;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const allowedOrigin = resolveCorsOrigin(request);
  const originHeader = request.headers.get("origin");

  if (pathname.startsWith("/api/") && originHeader) {
    if (request.method === "OPTIONS") {
      if (!allowedOrigin) {
        return NextResponse.json({ ok: false, error: "Origin not allowed." }, { status: 403 });
      }
      return new NextResponse(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": allowedOrigin,
          "Access-Control-Allow-Credentials": "true",
          "Access-Control-Allow-Methods": CORS_METHODS,
          "Access-Control-Allow-Headers": CORS_HEADERS,
          "Access-Control-Max-Age": "600",
          Vary: "Origin",
        },
      });
    }
    // Cross-origin writes are rejected outright. Cross-origin reads simply
    // receive no CORS grant, so browsers cannot read the response.
    if (!allowedOrigin && ["POST", "PUT", "PATCH", "DELETE"].includes(request.method)) {
      return NextResponse.json(
        { ok: false, error: "Origin not allowed." },
        { status: 403, headers: { Vary: "Origin" } },
      );
    }
  }

  const response = await handleRequest(request);
  return withCorsHeaders(response, request, allowedOrigin);
}

async function handleRequest(request: NextRequest): Promise<NextResponse> {
  const { pathname, search } = request.nextUrl;

  const canonical = canonicalHost();
  if (canonical) {
    const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const requestHost = (forwardedHost ?? request.headers.get("host"))?.split(":")[0]?.toLowerCase();
    if (requestHost && requestHost === `www.${canonical.hostname.toLowerCase()}`) {
      const url = request.nextUrl.clone();
      url.protocol = canonical.protocol;
      url.host = canonical.host;
      return NextResponse.redirect(url, 308);
    }
  }

  const caseSensitivePath = ["/invoice/", "/delivery/", "/api/delivery/"].some((prefix) =>
    pathname.startsWith(prefix),
  );
  if (!caseSensitivePath && pathname !== pathname.toLowerCase()) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.toLowerCase();
    return NextResponse.redirect(url, 308);
  }

  const isAdminPage = pathname.startsWith("/admin");
  const isAdminApi = pathname.startsWith("/api/admin");

  if (!isAdminPage && !isAdminApi) {
    if (request.method === "GET" || request.method === "HEAD") {
      const guard = await guardStorefrontSlug(pathname);
      if (guard.action === "redirect") {
        return NextResponse.redirect(new URL(guard.target, request.url), 308);
      }
      if (guard.action === "not-found") {
        const notFoundUrl = new URL("/_not-found", request.url);
        return NextResponse.rewrite(notFoundUrl, { status: 404 });
      }
    }
    if (pathname === "/" && (request.method === "GET" || request.method === "HEAD")) {
      // Rotate the homepage promo slot: returning visitors alternate between
      // the marketplace showcase and the promo tiles. The choice is made here
      // and handed to the page as a request header, which keeps the render
      // pure (no randomness or clock reads during render).
      const current = request.cookies.get(PROMO_SLOT_COOKIE)?.value;
      const next = current === "marketplace" ? "promos" : "marketplace";
      const requestHeaders = new Headers(request.headers);
      requestHeaders.set("x-promo-slot", next);
      const rotated = NextResponse.next({ request: { headers: requestHeaders } });
      rotated.cookies.set(PROMO_SLOT_COOKIE, next, {
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
      });
      return rotated;
    }

    return NextResponse.next();
  }

  if (["POST", "PUT", "PATCH", "DELETE"].includes(request.method)) {
    const origin = request.headers.get("origin");
    const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const host = (forwardedHost ?? request.headers.get("host"))?.toLowerCase();
    if (origin) {
      try {
        if (new URL(origin).host.toLowerCase() !== host) {
          return NextResponse.json({ ok: false, error: "Cross-site request blocked." }, { status: 403 });
        }
      } catch {
        return NextResponse.json({ ok: false, error: "Invalid request origin." }, { status: 403 });
      }
    }
  }

  const isPublic = PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
  const token = request.cookies.get(COOKIE_NAME)?.value;
  const payload = token ? await verifyAdminToken(token) : null;

  if (isAdminPage && isPublic) {
    if (payload && pathname === "/admin/login") {
      return NextResponse.redirect(new URL("/admin", request.url));
    }
    return NextResponse.next();
  }

  if (!payload) {
    if (isAdminApi) {
      return NextResponse.json({ ok: false, error: "Authentication required." }, { status: 401 });
    }
    const login = new URL("/admin/login", request.url);
    login.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(login);
  }

  const response = NextResponse.next();
  const secondsLeft = payload.exp - Math.floor(Date.now() / 1000);
  const days = Number.parseInt(process.env.ADMIN_SESSION_DAYS ?? "7", 10);
  const sessionSeconds = (Number.isFinite(days) ? days : 7) * 86400;

  if (secondsLeft < sessionSeconds - 86400) {
    const refreshed = await createAdminToken({
      uid: payload.uid,
      role: payload.role,
      sv: payload.sv,
      exp: Math.floor(Date.now() / 1000) + sessionSeconds,
    });
    response.cookies.set(COOKIE_NAME, refreshed, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: sessionSeconds,
    });
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next|.*\\..*).*)"],
};
