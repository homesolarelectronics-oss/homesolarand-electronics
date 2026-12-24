# Production deployment checklist

## Environment (validate at startup)

- [ ] `MONGODB_URI` — Atlas connection string; function region and Atlas region verified to match
- [ ] `APP_SECRET` (admin session signing + SMTP password encryption, 32+ chars), `CUSTOMER_APP_SECRET` (NextAuth/customer sessions, 32+ chars, different from `APP_SECRET`), `INVOICE_SIGNING_SECRET` (invoice/delivery signing, 32+ chars, dedicated value — production signing fails closed without it; `APP_SECRET` is a development-only fallback)
- [ ] `NEXT_PUBLIC_SITE_URL` — final production origin, HTTPS, no trailing slash (used for canonical URLs, sitemap, feeds, emails, invoices and OAuth redirects; `www.` redirects to this host)
- [ ] `CUSTOMER_SESSION_DAYS` (default 30), `ADMIN_SESSION_DAYS` (default 7)
- [ ] `TEST_ORDER_ENABLED` unset/false and `TEST_ORDER_SECRET` unset — `/api/test/order` always returns 404 in production
- [ ] `CUSTOMER_APP_SECRET` and `APP_SECRET` rotated from any development value; changing `APP_SECRET` invalidates sessions and saved SMTP passwords
- [ ] `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` — server only, never logged or committed; the upload path throws at upload time when missing (startup validation is a follow-up)
- [ ] `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` — public cloud name for the image loader
- [ ] `CLOUDINARY_UPLOAD_FOLDER` (default `solar-store`) / `MEDIA_STORAGE=cloudinary`
- [ ] `IMAGE_DELIVERY=cloudinary|proxy` — default `cloudinary`; proxy mode requires the CDN rule (see hosting doc)
- [ ] `NEXT_PUBLIC_RUM_SAMPLE_RATE` (default 0.2)
- [ ] `CRON_SECRET` (32+ chars) sent as `Authorization: Bearer <secret>` or `x-cron-secret` to all seven `/api/cron/*` endpoints; cron schedules configured for `/api/cron/trending`, `related-products`, `cart-abandonment`, `outbox`, `retention`, `fraud-review`, `inventory-forecast`
- [ ] `INDEXNOW_KEY` (optional), Google OAuth, SMTP, WhatsApp Cloud API credentials as needed (see sections below)
- [ ] `.env.local` values are set in the hosting dashboard, not committed

## Manual setup before hosting (cannot be done from code)

- [ ] **Domain and DNS:** point the apex domain and `www` at the host; set `NEXT_PUBLIC_SITE_URL` to the HTTPS apex; enable the `www` → apex 308 redirect logic in `src/proxy.ts`; force HTTPS and keep HSTS on; verify TLS certificate auto-renewal.
- [ ] **Google sign-in:** create a Google Cloud project, configure the OAuth consent screen, create a Web application OAuth client, add `https://your-domain.com/api/auth/callback/google` (and the localhost callback for development) as Authorized redirect URIs, then set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in production env. Verify `/login` → Google → callback returns a session.
- [ ] **Search indexing:** set `NEXT_PUBLIC_SITE_URL`, verify `/robots.txt` and `/sitemap.xml` (chunked) respond on the production domain, submit `https://your-domain.com/sitemap.xml` in Google Search Console and Bing Webmaster Tools, and verify the property. `/compare`, `/search`, `/cart`, `/wishlist`, `/account`, `/admin`, order/invoice/delivery pages are intentionally noindex/disallowed.
- [ ] **Business and invoice settings:** in Admin → Settings → General, Business/Invoice and Invoices & delivery, set legal business name, TIN, address, phone, support email, logo, VAT rate, invoice prefix and payment terms. Test-generate an invoice PDF and check the EBM/VAT toggle and seller details. Configure `INVOICE_SIGNING_SECRET`.
- [ ] **Email delivery:** configure SMTP in Admin → Settings → Email (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM_EMAIL`), verify the sender domain, publish SPF, DKIM and DMARC DNS records for the sending domain, send a test order-confirmation and invoice email, and check the admin outbox/email log.
- [ ] **WhatsApp (if enabled):** set `WHATSAPP_ENABLED`, Meta Cloud API phone number ID, access token, app secret and webhook verify token; register `https://your-domain.com/api/webhooks/whatsapp` in Meta with `messages` subscription; approve the templates in `docs/whatsapp-templates.md`.
- [ ] **Legal pages in production DB:** seed or publish the CMS pages (`/returns-and-refunds`, `/shipping-and-delivery`, `/warranty`, `/about-us`, `/faq`) and verify footer links return 200. Have a Rwandan-qualified reviewer approve the Privacy Policy (including cookie/analytics disclosure and NCSA rights), Terms & Conditions, returns/refund and warranty terms before launch. Confirm the real payment methods listed in the Terms match checkout.
- [ ] **Admin accounts:** run `npx tsx scripts/seed.ts` and `npx tsx scripts/create-admin-users.ts` with strong `ADMIN_SEED_PASSWORD` / `ADMIN_*_PASSWORD` values from the hosting secret store, rotate any password shared during setup, and remove unused staff accounts. MFA is not implemented; restrict `/admin` access by strong unique passwords and hosting-level controls.
- [ ] **Cloudinary:** use production cloud credentials (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`), run `npm run images:warm` after deploy, and confirm remote image hosts match `next.config.ts`.
- [ ] **Atlas:** restrict network access to hosting egress IPs, enable backups, place the cluster in the same region as the app. Run `npm run db:seed` only against the intended production database.
- [ ] **Monitoring:** connect host logs/error monitoring, verify `/api/cron/*` runs succeed with `CRON_SECRET`, and check the RUM endpoint `/api/vitals` is receiving samples.

## Build and deploy

- [ ] `npm run qa` green (typecheck, lint, build, test-DB reseed, integrity, SEO, unit, e2e, a11y)
- [ ] `next build` completes with zero errors; warnings reviewed (pre-existing test-route "use cache" notices on `/api/test/order` only)
- [ ] `npm run budgets` reviewed — known failures (CSS, framework JS, fonts) documented in `PERFORMANCE_REPORT.md`
- [ ] `npm run images:warm` run **after** deploy (warms every Cloudinary variant)
- [ ] Smoke-check the live home, category and product pages return 200
- [ ] Rollback procedure ready: redeploy previous build; Atlas data is untouched by deploys

## Security

- [ ] HTTPS enforced; HSTS on
- [ ] Security headers present (CSP allows self + Cloudinary + `worker-src 'self'`, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy)
- [ ] `noindex` + `no-store` on `/invoice/*` and `/delivery/*` (configured in `next.config.ts`)
- [ ] Atlas network access restricted to the hosting provider's egress IPs; connection limits checked against the plan tier
- [ ] No `Set-Cookie` on cacheable responses (public pages are static/ISR)

## Caching

- [ ] Public pages static/ISR (build route table verified)
- [ ] `_next/static`, fonts, Cloudinary assets: `max-age=31536000, immutable`
- [ ] Service worker active: install/update flow verified, kill switch endpoint reachable, `/admin`, `/api`, auth, checkout, order, invoice, delivery, wishlist never cached

## Post-deploy verification (real Rwandan connection)

- [ ] TTFB and full page load measured from Kigali and Musanze (home, category, product, cart)
- [ ] Lighthouse on `slow4g` + `3g` with CPU throttling; numbers recorded in `PERFORMANCE_REPORT.md`
- [ ] Click-to-paint ≤ 100 ms on repeat navigation; back/forward restore ≤ 100 ms
- [ ] Cloudinary first-hit vs cached-hit compared after warm-up
- [ ] RUM samples arriving (Admin → Performance)

## Operations

- [ ] Atlas backups enabled; retention documented
- [ ] Error monitoring connected (host provider logs + error beacon)
- [ ] Cache purge procedure: on-demand revalidation from admin already covers category/product/homepage/navigation tags
- [ ] Cloudinary usage watched (transformations and bandwidth) — admin warning hook is a follow-up