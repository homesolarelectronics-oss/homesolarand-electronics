import { CurrencyProvider } from "@/components/currency/CurrencyProvider";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { FloatingSocialIcons, MobileSocialRow } from "@/components/layout/FloatingSocialIcons";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { ServiceWorkerRegister } from "@/components/layout/ServiceWorkerRegister";
import { WebVitals } from "@/components/layout/WebVitals";
import { getSetting } from "@/lib/admin/settings";
import { resolveStoreCurrency } from "@/lib/calculator";
import {
  getActiveCampaignDisplay,
  getNavCategories,
  getSiteContent,
} from "@/lib/data";
import type {
  PromoStripData,
  SiteContentData,
} from "@/types";
import { Agent } from "@/components/agent/Agent";

/**
 * Landing promo-strip copy: active campaign banner when enabled, otherwise
 * the hero headline. The retired sale-strip copy is intentionally never used.
 */
function buildPromoStrip(
  content: SiteContentData,
  campaign: Awaited<ReturnType<typeof getActiveCampaignDisplay>>,
): PromoStripData {
  const banner = campaign?.storefront;
  if (banner?.bannerEnabled) {
    const message = [banner.bannerTitle.trim(), banner.bannerSubtitle.trim()]
      .filter(Boolean)
      .join(" — ");
    if (message) {
      return {
        message,
        ctaLabel: banner.bannerCtaLabel.trim() || "Shop now",
        ctaHref: banner.bannerCtaHref || "/search",
      };
    }
  }

  return {
    message: [content.hero.titleStrong, content.hero.titleLight]
      .filter(Boolean)
      .join(" "),
    ctaLabel: content.hero.cta.label,
    ctaHref: content.hero.cta.href,
  };
}

export default async function StorefrontLayout({ children }: { children: React.ReactNode }) {
  const [content, general, contact, navCategories, campaign] = await Promise.all([
    getSiteContent(),
    getSetting("general"),
    getSetting("contact"),
    getNavCategories(),
    getActiveCampaignDisplay(),
  ]);
  const promoStrip = buildPromoStrip(content, campaign);

  // Res.cloudinary.com serves every product/category image; warming the
  // connection before the first image request saves DNS + TCP + TLS round
  // trips (seconds on slow networks).

  if (general.maintenanceMode) {
    return (
      <main id="main-content" className="container-page flex min-h-screen items-center justify-center py-20">
        <div className="max-w-[520px] text-center">
          <h1 className="text-[30px] font-semibold tracking-[-0.03em] text-navy">{general.storeName}</h1>
          <p className="mt-4 text-[15px] leading-7 text-muted">{general.maintenanceMessage}</p>
          <p className="mt-6 text-[12px] text-muted">
            {contact.supportEmail} · {contact.primaryPhone}
          </p>
        </div>
      </main>
    );
  }

  return (
    <CurrencyProvider
      storeCurrency={resolveStoreCurrency(general.currency)}
      currencyFormat={general.currencyFormat}
      currencySymbol={general.currencySymbol}
    >
      <link rel="preconnect" href="https://res.cloudinary.com" crossOrigin="anonymous" />
      <link rel="dns-prefetch" href="https://res.cloudinary.com" />
      <link rel="manifest" href="/manifest.webmanifest" />
      <Header
        content={content}
        brand={{ name: general.storeName, logo: general.logo }}
        contact={contact}
        categories={navCategories}
        promoStrip={promoStrip}
      />
      <main id="main-content" className="flex-1">{children}</main>
      <ServiceWorkerRegister />
      <WebVitals />
      <MobileSocialRow socials={content.footer?.socials ?? content.hero?.socials ?? []} />
      <Footer
        content={content}
        contact={contact}
        brand={{ name: general.storeName, logo: general.logoLight || general.logo }}
      />
      <FloatingSocialIcons socials={content.footer?.socials ?? content.hero?.socials ?? []} />

      <Agent
        initialMessages={[
          {
            id: "1",
            text: "Hello! I'm the Solar Assistant. I know everything about our solar panels, electronics, and this store. Ask me anything! 👇",
            sender: "agent",
            timestamp: Date.now(),
          },
        ]}
      />

      <MobileBottomNav />
    </CurrencyProvider>
  );
}
