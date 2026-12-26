/*
 * Storefront service worker (vanilla, no build step).
 *
 * Goals (from the production speed pass):
 *  - previously visited public pages keep working when the network is slow or
 *    offline (navigations are network-first, with a cached fallback),
 *  - same-origin static assets, fonts and images are served from cache first;
 *    cross-origin media (Cloudinary) stays with the browser HTTP cache, since
 *    the page CSP only permits same-origin connects inside the worker,
 *  - nothing private is ever cached: admin, api mutations, auth, account,
 *    checkout, order, invoice, delivery, wishlist, and any response that
 *    carries cookies/authorization headers are bypassed.
 *
 * Bump VERSION whenever the cache layout or fetch strategy changes so every
 * returning browser drops its previous offline cache on activation. New
 * versions also take over immediately (skipWaiting + clients.claim) instead of
 * staying parked behind old tabs after a deployment.
 */

const VERSION = "solarhome-v3";
const OFFLINE_URL = "/offline";
const PRECACHE = `${VERSION}-precache`;
const CACHE_HTML = `${VERSION}-html`;
const CACHE_STATIC = `${VERSION}-static`;
const CACHE_IMAGE = `${VERSION}-image`;
const CACHE_API = `${VERSION}-api`;
const ALL_CACHES = [PRECACHE, CACHE_HTML, CACHE_STATIC, CACHE_IMAGE, CACHE_API];

const KILL_SWITCH_URL = "/api/performance/service-worker";

// Paths that must never be cached or intercepted.
const EXCLUDED_PREFIXES = [
  "/admin",
  "/account",
  "/order",
  "/invoice",
  "/delivery",
  "/checkout",
  "/cart",
  "/wishlist",
  "/login",
  "/register",
  "/reset-password",
  "/forgot-password",
  "/verify",
  "/api/performance",
];

// Public GET APIs that are safe to serve stale-while-revalidate.
const PUBLIC_API_PREFIXES = [
  "/api/products/by-ids",
  "/api/products/trending",
  "/api/products/compare",
  "/api/search",
  "/api/home/in-stock/categories",
];

const HTML_MAX_ENTRIES = 50;
const IMAGE_MAX_ENTRIES = 200;
const API_MAX_ENTRIES = 50;
const API_MAX_AGE_SECONDS = 60;

function isExcluded(pathname) {
  return EXCLUDED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function isImage(request, url) {
  return (
    request.destination === "image" ||
    /\.(png|jpe?g|webp|gif|svg|avif|ico)$/i.test(url.pathname)
  );
}

async function trimCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= maxEntries) return;
  for (const key of keys.slice(0, keys.length - maxEntries)) {
    await cache.delete(key);
  }
}

async function cachePut(cacheName, request, response) {
  const cache = await caches.open(cacheName);
  await cache.put(request, response);
}

async function cacheFirst(request, cacheName, maxEntries) {
  const cached = await caches.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response && (response.ok || response.type === "opaque")) {
      await cachePut(cacheName, request, response.clone());
      await trimCache(cacheName, maxEntries);
    }
    return response;
  } catch (error) {
    if (request.mode === "navigate") {
      const offline = await caches.match(OFFLINE_URL);
      if (offline) return offline;
    }
    throw error;
  }
}

async function staleWhileRevalidate(request, cacheName, maxEntries, maxAgeSeconds) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  const cachedAt = cached ? Number(cached.headers.get("x-sw-cached-at") ?? 0) : 0;
  const expired = !cachedAt || Date.now() - cachedAt > maxAgeSeconds * 1000;

  const revalidate = async () => {
    try {
      const response = await fetch(request);
      if (!response || !response.ok) return null;
      const headers = new Headers(response.headers);
      // fetch() already decoded the body; keeping these headers on the rebuilt
      // response makes the browser try to decode it a second time.
      headers.delete("content-encoding");
      headers.delete("content-length");
      headers.delete("transfer-encoding");
      headers.set("x-sw-cached-at", String(Date.now()));
      const stamped = new Response(await response.arrayBuffer(), {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
      try {
        await cache.put(request, stamped.clone());
        await trimCache(cacheName, maxEntries);
      } catch {
        /* cache quota/opaque error: still serve the fresh response */
      }
      return stamped;
    } catch {
      /* offline: fall back to the cached copy below */
      return null;
    }
  };

  if (cached && !expired) return cached;
  const fresh = await revalidate();
  if (fresh) return fresh;
  if (cached) return cached;
  return new Response(JSON.stringify({ ok: false, error: "offline" }), {
    status: 503,
    headers: { "content-type": "application/json" },
  });
}

/**
 * Navigations: always prefer a fresh network response so a new deployment is
 * visible on the first load. Successful pages replace the cached copy; the
 * cache is only used as an offline fallback. Navigation preload keeps the
 * network read fast.
 */
async function handleNavigation(event) {
  const request = event.request;
  try {
    const response =
      (event.preloadResponse && (await event.preloadResponse)) || (await fetch(request));
    if (response && response.ok) {
      const cache = await caches.open(CACHE_HTML);
      await cache.put(request, response.clone());
      await trimCache(CACHE_HTML, HTML_MAX_ENTRIES);
      return response;
    }
    if (response) return response;
  } catch {
    /* offline: serve the cached copy or offline page below */
  }
  const cached = await caches.match(request);
  if (cached) return cached;
  const offline = await caches.match(OFFLINE_URL);
  if (offline) return offline;
  return new Response("You appear to be offline. Please reconnect to continue.", {
    status: 503,
    headers: { "content-type": "text/plain" },
  });
}

async function checkKillSwitch() {
  try {
    const response = await fetch(KILL_SWITCH_URL, { cache: "no-store" });
    if (!response.ok) return;
    const data = await response.json();
    if (data && data.enabled === false) {
      for (const name of ALL_CACHES) {
        await caches.delete(name);
      }
      await self.registration.unregister();
    }
  } catch {
    /* offline — keep the worker alive */
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(PRECACHE);
      await cache.addAll([OFFLINE_URL]);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      if (self.registration.navigationPreload) {
        await self.registration.navigationPreload.enable();
      }
      const keys = await caches.keys();
      await Promise.all(
        keys.map((key) => (ALL_CACHES.includes(key) ? undefined : caches.delete(key))),
      );
      await self.clients.claim();
      await checkKillSwitch();
      // Re-check the kill switch periodically without interrupting browsing.
      self.setInterval(checkKillSwitch, 15 * 60 * 1000);
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  // Cross-origin assets (Cloudinary product photos, etc.) are left to the
  // browser HTTP cache. Fetching them inside the service worker is blocked by
  // the worker's connect-src CSP and would break every image once the worker
  // controls the page.
  if (url.origin !== self.location.origin) return;
  if (isExcluded(url.pathname)) return;

  // RSC payload requests stay with the Next.js router cache and the browser.
  if (url.searchParams.has("_rsc")) return;

  if (request.mode === "navigate") {
    event.respondWith(handleNavigation(event));
    return;
  }

  if (url.pathname.startsWith("/_next/static")) {
    event.respondWith(cacheFirst(request, CACHE_STATIC, 300));
    return;
  }

  if (isImage(request, url) || /\.(woff2?|ttf|otf|eot)$/i.test(url.pathname)) {
    event.respondWith(cacheFirst(request, CACHE_IMAGE, IMAGE_MAX_ENTRIES));
    return;
  }

  if (PUBLIC_API_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) {
    event.respondWith(
      staleWhileRevalidate(request, CACHE_API, API_MAX_ENTRIES, API_MAX_AGE_SECONDS),
    );
    return;
  }

  // Everything else: let the network handle it untouched.
});