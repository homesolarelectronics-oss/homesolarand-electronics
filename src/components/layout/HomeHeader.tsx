"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Camera, ChevronDown, FileText, Menu, Search, UserRound } from "lucide-react";
import { CurrencySelector } from "@/components/currency/CurrencySelector";
import { HeaderCounts } from "@/components/layout/HeaderCounts";
import { MobileMenu } from "@/components/layout/MobileMenu";
import { PromoStrip } from "@/components/layout/PromoStrip";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { SocialIcon } from "@/components/ui/SocialIcon";
import { storefrontNavItems } from "@/lib/storefront-nav";
import { buildWhatsAppLink } from "@/lib/whatsapp-core";
import type { ContactSettings } from "@/lib/admin/settings-defaults";
import type {
  NavCategory,
  NavLink,
  PromoStripData,
  SiteContentData,
} from "@/types";

// The search dialog is only mounted when opened, so its code (and the
// debounce/results UI) stays out of the initial storefront bundle.
const SmartSearchDialog = dynamic(
  () => import("@/components/search/SmartSearchDialog").then((mod) => mod.SmartSearchDialog),
  { ssr: false },
);

/**
 * Site header.
 *
 * Landing state (homepage while the hero is in view): promo strip +
 * logo/actions row + category/nav row over a warm background. The hero below
 * carries the big search box.
 *
 * Compact state (after scrolling past the hero, and permanently on every
 * inner page): promo retracts, the search field sits between the logo and the
 * actions, and the nav row stays underneath. The fixed header is paired with
 * a spacer so it never changes the document flow on scroll.
 */
export function HomeHeader({
  header,
  brand,
  contact,
  categories,
  promoStrip,
  forceCompact = false,
}: {
  header: SiteContentData["header"];
  brand: { name: string; logo: string };
  contact: ContactSettings;
  categories: NavCategory[];
  promoStrip: PromoStripData;
  /** Inner pages: stay in the compact search header permanently. */
  forceCompact?: boolean;
}) {
  const pathname = usePathname();
  const [compact, setCompact] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const isCompact = forceCompact || compact;

  const openSearch = useCallback(() => setSearchOpen(true), []);
  const closeSearch = useCallback(() => setSearchOpen(false), []);

  // Switch to the compact header once the hero's bottom sentinel reaches the
  // top of the viewport; switch back when scrolling up into the hero again.
  useEffect(() => {
    if (forceCompact) return;
    let frame = 0;

    const update = () => {
      frame = 0;
      const sentinel = document.getElementById("home-hero-sentinel");
      const pastHero = sentinel
        ? sentinel.getBoundingClientRect().top <= 0
        : window.scrollY > 560;
      setCompact((current) => (current === pastHero ? current : pastHero));
    };

    const schedule = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [forceCompact]);

  useEffect(() => {
    if (!header.searchEnabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [header.searchEnabled]);

  const activeCategorySlug =
    pathname?.startsWith("/category/") ? pathname.split("/")[2] : null;
  const navItems = storefrontNavItems(header.nav);
  const contactWhatsAppNumber = contact.whatsappNumber?.trim() || contact.primaryPhone?.trim() || "";
  const contactWhatsAppHref = contactWhatsAppNumber
    ? buildWhatsAppLink(contactWhatsAppNumber, `Hello ${brand.name}, I have a question.`)
    : null;
  const spacerClass = forceCompact
    ? header.searchEnabled
      ? "h-[152px] lg:h-[112px]"
      : "h-[100px] lg:h-[112px]"
    : "h-[144px] lg:h-[164px]";

  return (
    <>
      {/* Reserves the header's height in the document flow. */}
      <div aria-hidden="true" className={`${spacerClass} shrink-0`} />

      <header
        className={`fixed inset-x-0 top-0 z-50 transition-[background-color,box-shadow] duration-300 ease-out ${
          isCompact
            ? "bg-white/95 shadow-[0_10px_30px_rgba(11,31,58,0.10)] backdrop-blur"
            : "bg-[#faf8f4]"
        }`}
      >
        {forceCompact ? null : <PromoStrip promo={promoStrip} collapsed={isCompact} />}

        {/* Desktop top row: logo, compact search (scrolled state), actions. */}
        <div className="container-page hidden lg:block">
          <div
            className={`flex items-center gap-4 transition-[height] duration-300 ease-out ${
              isCompact ? "h-[68px]" : "h-[84px]"
            }`}
          >
            <Link
              href="/"
              aria-label={brand.name}
              className="flex shrink-0 items-center"
            >
              <Image
                src={header.logo || brand.logo}
                alt={brand.name}
                width={867}
                height={177}
                priority
                className={`w-auto transition-[height] duration-300 ease-out ${
                  isCompact ? "h-[40px] xl:h-[44px]" : "h-[50px] xl:h-[56px]"
                }`}
              />
            </Link>

            <div
              className={`flex min-w-0 flex-1 items-center justify-center px-1 transition-opacity duration-300 ease-out xl:px-4 ${
                isCompact ? "opacity-100" : "pointer-events-none opacity-0"
              }`}
            >
              {header.searchEnabled && isCompact ? (
                <CompactSearchTrigger
                  placeholder={header.searchPlaceholder}
                  onClick={openSearch}
                  className="max-w-[780px]"
                />
              ) : null}
            </div>

            <div className="flex shrink-0 items-center gap-3 xl:gap-5">
              <div className="flex h-10 shrink-0 items-center rounded-full px-1 transition-colors hover:bg-tile">
                <CurrencySelector codes={header.currencies} />
              </div>

              <ThemeToggle />

              <HeaderCounts
                labels={{ wishlist: header.wishlistLabel, cart: header.cartLabel }}
              />

              <Link
                href="/login"
                aria-label={header.accountLabel}
                className="flex items-center gap-2 text-[13px] font-semibold tracking-[0.04em] text-ink transition-colors hover:text-amber-ink"
              >
                <UserRound className="h-[22px] w-[22px]" strokeWidth={1.8} />
                <span className="hidden 2xl:inline">{header.accountLabel}</span>
              </Link>

              <Link
                href="/register"
                className="btn-press inline-flex h-10 shrink-0 items-center justify-center rounded-full bg-brand px-4 text-[12.5px] font-bold text-white transition-shadow hover:shadow-[0_8px_20px_rgba(255,107,26,0.22)] xl:px-5"
              >
                Create account
              </Link>
            </div>
          </div>
        </div>

        {/* Desktop navigation row: category menu, nav links, contact utility. */}
        <nav aria-label="Primary" className="hidden lg:block">
          <div className="container-page flex h-11 items-center justify-between gap-4">
            <div className="flex items-center gap-5 xl:gap-7">
              <AllCategoriesMenu categories={categories} isCompact={isCompact} />
              {navItems.map((item) => (
                <HeaderNavItem
                  key={item.label}
                  item={item}
                  categories={categories}
                  isCompact={isCompact}
                />
              ))}
            </div>

            <div className={`hidden items-center gap-4 text-muted lg:flex ${isCompact ? "text-[12.5px]" : "text-[13.5px]"}`}>
              <Link
                href="/about-us"
                className="font-medium text-ink transition-colors hover:text-amber-ink"
              >
                About ssh_rwanda.com
              </Link>
              {contact.supportEmail ? (
                <a
                  href={`mailto:${contact.supportEmail}`}
                  className="transition-colors hover:text-navy"
                >
                  {contact.supportEmail}
                </a>
              ) : null}
              {contact.primaryPhone ? (
                contactWhatsAppHref ? (
                  <a
                    href={contactWhatsAppHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Chat on WhatsApp at ${contact.primaryPhone}`}
                    className="inline-flex items-center gap-1.5 transition-colors hover:text-navy"
                  >
                    <SocialIcon
                      platform="whatsapp"
                      className="h-[15px] w-[15px] shrink-0 text-brand"
                    />
                    {contact.primaryPhone}
                  </a>
                ) : (
                  <a
                    href={`tel:${contact.primaryPhone}`}
                    className="transition-colors hover:text-navy"
                  >
                    {contact.primaryPhone}
                  </a>
                )
              ) : null}
            </div>
          </div>
        </nav>

        {/* Mobile / tablet header. */}
        <div className="lg:hidden">
          <div className="container-page">
            <div
              className={`grid grid-cols-[1fr_auto_1fr] items-center gap-3 transition-[height] duration-300 ease-out ${
                isCompact ? "h-14" : "h-16"
              }`}
            >
              <div className="flex min-w-0 items-center justify-start">
                <MobileMenu header={header} />
              </div>
              <Link
                href="/"
                aria-label={brand.name}
                className="flex shrink-0 items-center justify-self-center"
              >
                <Image
                  src={header.logo || brand.logo}
                  alt={brand.name}
                  width={867}
                  height={177}
                  priority
                  className="h-[40px] w-auto sm:h-[46px]"
                />
              </Link>
              <div className="flex min-w-0 items-center justify-end">
                <Link
                  href="/login"
                  aria-label="Account"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-white text-navy transition-colors hover:bg-brand hover:text-white hover:border-brand"
                >
                  <UserRound className="h-[22px] w-[22px]" strokeWidth={1.8} />
                </Link>
              </div>
            </div>

            <div
              inert={!isCompact}
              className={`overflow-hidden transition-all duration-300 ease-out ${
                isCompact && header.searchEnabled
                  ? "h-[52px] opacity-100"
                  : "h-0 opacity-0"
              }`}
            >
              {header.searchEnabled ? (
                <div className="flex h-full items-center pb-1">
                  <CompactSearchTrigger
                    placeholder={header.searchPlaceholder}
                    onClick={openSearch}
                  />
                </div>
              ) : null}
            </div>
          </div>

          <nav
            aria-label="Categories"
            className={`overflow-hidden transition-[height] duration-300 ease-out ${
              isCompact ? "h-11" : "h-12"
            }`}
          >
            <div className="container-page flex h-full items-center">
              <div className="flex w-full flex-nowrap items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <Link
                  href="/search"
                  aria-current={activeCategorySlug ? undefined : "true"}
                  className={`inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-full border px-3.5 font-semibold transition-colors ${
                    activeCategorySlug
                      ? "border-line bg-white text-muted hover:border-brand hover:text-brand"
                      : "border-navy bg-navy text-white"
                  } ${isCompact ? "text-[12px]" : "text-[13px]"}`}
                >
                  All
                </Link>
                {categories.map((category) => {
                  const active = activeCategorySlug === category.slug;
                  return (
                    <Link
                      key={category.id}
                      href={`/category/${category.slug}`}
                      aria-current={active ? "true" : undefined}
                      className={`inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-full border px-3.5 font-semibold transition-colors ${
                        active
                          ? "border-navy bg-navy text-white"
                          : "border-line bg-white text-muted hover:border-brand hover:text-brand"
                      } ${isCompact ? "text-[12px]" : "text-[13px]"}`}
                    >
                      {category.name}
                    </Link>
                  );
                })}
              </div>
            </div>
          </nav>
        </div>
      </header>

      {searchOpen ? (
        <SmartSearchDialog
          open
          onClose={closeSearch}
          placeholder={header.searchPlaceholder}
        />
      ) : null}
    </>
  );
}

function CompactSearchTrigger({
  placeholder,
  onClick,
  className,
}: {
  placeholder: string;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`btn-press flex h-11 w-full items-center rounded-full bg-[#111111] p-[2px] text-left shadow-[0_8px_24px_rgba(17,17,17,0.08)] transition-shadow hover:shadow-[0_12px_28px_rgba(17,17,17,0.12)] lg:h-[50px] ${className ?? ""}`}
    >
      <span className="flex h-full w-full min-w-0 items-center rounded-full bg-white pl-4 pr-[5px] lg:pl-6 lg:pr-[6px]">
        <span className="min-w-0 flex-1 truncate text-[13px] font-normal text-muted lg:text-[16px]">
          {placeholder}
        </span>
        <span
          aria-hidden="true"
          className="flex shrink-0 items-center gap-2 pr-2 text-navy lg:gap-3 lg:pr-3"
        >
          <Camera className="h-[19px] w-[19px] lg:h-[24px] lg:w-[24px]" strokeWidth={1.6} />
          <FileText className="h-[19px] w-[19px] lg:h-[24px] lg:w-[24px]" strokeWidth={1.6} />
        </span>
        <span className="flex h-[34px] shrink-0 items-center gap-1.5 rounded-full bg-brand px-3.5 text-[12.5px] font-bold text-white shadow-[0_6px_16px_rgba(255,107,26,0.2)] lg:h-[40px] lg:gap-2 lg:px-6 lg:text-[15px]">
          <Search className="h-4 w-4 lg:h-[19px] lg:w-[19px]" strokeWidth={2.2} aria-hidden="true" />
          <span className="hidden sm:inline">Search</span>
        </span>
        <span className="sr-only"> — open search</span>
      </span>
    </button>
  );
}

function CategoryChip({ category, isCompact }: { category: NavCategory; isCompact?: boolean }) {
  return (
    <Link
      href={`/category/${category.slug}`}
      className={`inline-flex items-center rounded-full border border-line bg-white px-3.5 py-1.5 font-medium tracking-[0.01em] text-muted transition-colors hover:border-brand hover:bg-brand-pale hover:text-navy ${
        isCompact ? "text-[13px]" : "text-[14px]"
      }`}
    >
      {category.name}
    </Link>
  );
}

function AllCategoriesMenu({ categories, isCompact }: { categories: NavCategory[]; isCompact?: boolean }) {
  return (
    <div className="group relative flex h-full items-center">
      <Link
        href="/categories"
        className={`flex items-center gap-1.5 font-semibold tracking-[0.03em] text-ink transition-colors hover:text-amber-ink ${
          isCompact ? "text-[13px]" : "text-[14px]"
        }`}
      >
        <Menu className="h-4 w-4" strokeWidth={1.9} />
        All categories
      </Link>

      {categories.length ? (
        <div className="pointer-events-none absolute left-0 top-[calc(100%-2px)] z-50 w-[min(440px,calc(100vw-3rem))] translate-y-2 rounded-full border border-line bg-white p-3 opacity-0 shadow-[0_18px_45px_rgba(11,31,58,0.12)] transition-all duration-150 group-hover:pointer-events-auto group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:translate-y-0 group-focus-within:opacity-100">
          <div className="flex max-h-[min(360px,60vh)] flex-wrap gap-2 overflow-y-auto">
            {categories.map((category) => (
              <CategoryChip key={category.id} category={category} isCompact={isCompact} />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function HeaderNavItem({
  item,
  categories,
  isCompact,
}: {
  item: NavLink;
  categories: NavCategory[];
  isCompact?: boolean;
}) {
  const isCategoryMenu = item.source === "categories";
  const children = isCategoryMenu
    ? categories.map((category) => ({
        label: category.name,
        href: `/category/${category.slug}`,
      }))
    : (item.children ?? []);

  return (
    <div className="group relative flex h-full items-center">
      <Link
        href={item.href}
        className={`flex items-center gap-1.5 font-medium tracking-[0.04em] text-muted transition-colors hover:text-navy ${
          isCompact ? "text-[13px]" : "text-[14px]"
        }`}
      >
        {item.label}
        {children.length ? (
          <ChevronDown className="h-4 w-4" strokeWidth={1.9} />
        ) : null}
      </Link>

      {children.length ? (
        <div
          className={`pointer-events-none absolute top-[calc(100%-2px)] z-50 translate-y-2 rounded-full border border-line bg-white opacity-0 shadow-[0_18px_45px_rgba(11,31,58,0.12)] transition-all duration-150 group-hover:pointer-events-auto group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:translate-y-0 group-focus-within:opacity-100 ${
            isCategoryMenu
              ? "left-0 w-[min(440px,calc(100vw-3rem))] p-3"
              : "left-1/2 w-[230px] -translate-x-1/2 p-2"
          }`}
        >
          {isCategoryMenu ? (
            <div className="flex max-h-[min(360px,60vh)] flex-wrap gap-2 overflow-y-auto">
              {categories.map((category) => (
                <CategoryChip key={category.id} category={category} isCompact={isCompact} />
              ))}
            </div>
          ) : (
            children.map((child) => (
              <Link
                key={child.label}
                href={child.href}
                className={`block rounded-full px-3 py-2.5 font-medium tracking-[0.02em] text-muted transition-colors hover:bg-brand-pale hover:text-navy ${
                  isCompact ? "text-[13px]" : "text-[14px]"
                }`}
              >
                {child.label}
              </Link>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}
