"use client";

import { usePathname } from "next/navigation";
import { HomeHeader } from "@/components/layout/HomeHeader";
import type { ContactSettings } from "@/lib/admin/settings-defaults";
import type { NavCategory, PromoStripData, SiteContentData } from "@/types";

type HeaderProps = {
  content: SiteContentData;
  brand: { name: string; logo: string };
  contact: ContactSettings;
  categories: NavCategory[];
  /** Landing promo strip copy derived from the active campaign / defaults. */
  promoStrip?: PromoStripData | null;
};

/**
 * Site-wide header. The homepage landing hero keeps the expanded welcome
 * header and morphs into the compact search header once the hero scrolls
 * away; every other page uses the compact search header permanently.
 */
export function Header({ promoStrip, ...props }: HeaderProps) {
  const pathname = usePathname();

  // The About page uses a standalone breadcrumb bar instead of the storefront
  // navbar, so the page can present its own full-width layout from the top.
  // Product pages are also chrome-free: they carry their own glass back button.
  if (
    pathname === "/about-us" ||
    pathname === "/about" ||
    pathname?.startsWith("/product/")
  ) {
    return null;
  }

  const isHome = pathname === "/";
  const fallbackPromo: PromoStripData = {
    message: [props.content.hero.titleStrong, props.content.hero.titleLight]
      .filter(Boolean)
      .join(" "),
    ctaLabel: props.content.hero.cta.label,
    ctaHref: props.content.hero.cta.href,
  };

  return (
    <HomeHeader
      header={props.content.header}
      brand={props.brand}
      contact={props.contact}
      categories={props.categories}
      promoStrip={promoStrip ?? fallbackPromo}
      forceCompact={!isHome}
    />
  );
}
