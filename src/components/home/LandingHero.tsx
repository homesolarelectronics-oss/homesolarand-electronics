import Link from "next/link";
import { HeroSearchBox } from "@/components/search/HeroSearchBox";
import type { SiteContentData } from "@/types";

/**
 * Landing hero: warm wash, mode tabs and the large smart-search box. The
 * header above ("HomeHeader") morphs into its compact search state as soon as
 * the sentinel at the bottom of this section leaves the viewport.
 */
export function LandingHero({
  hero,
  searchPlaceholder,
  searchEnabled,
}: {
  hero: SiteContentData["hero"];
  searchPlaceholder: string;
  searchEnabled: boolean;
}) {
  return (
    <section
      aria-label="Find solar products"
      className="relative overflow-hidden bg-[linear-gradient(180deg,#fff8f0_0%,#fffdfb_48%,#f8fafc_100%)]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-amber/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 top-0 h-80 w-80 rounded-full bg-brand/10 blur-3xl"
      />

      <div className="container-page relative pb-7 pt-7 lg:pb-10 lg:pt-10">
        <h1 className="sr-only">
          {hero.titleStrong}
          {hero.titleLight ? ` ${hero.titleLight}` : ""}
        </h1>

        <nav
          aria-label="Shop by view"
          className="flex items-center justify-center gap-5 sm:gap-8 lg:gap-12"
        >
          <Link
            href="/search"
            className="relative pb-2 text-[19px] font-bold tracking-[-0.02em] text-amber-ink transition-colors sm:text-[24px] lg:text-[30px]"
          >
            Products
            <span
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-[3px] rounded-full bg-amber"
            />
          </Link>
          <span aria-hidden="true" className="h-6 w-px bg-line lg:h-8" />
          <Link
            href="/categories"
            className="pb-2 text-[19px] font-bold tracking-[-0.02em] text-navy transition-colors hover:text-amber-ink sm:text-[24px] lg:text-[30px]"
          >
            Categories
          </Link>
          <Link
            href="/guides"
            className="pb-2 text-[19px] font-bold tracking-[-0.02em] text-navy transition-colors hover:text-amber-ink sm:text-[24px] lg:text-[30px]"
          >
            Guides
          </Link>
        </nav>

        {searchEnabled ? (
          <div className="mx-auto mt-5 max-w-[840px] lg:mt-7">
            <HeroSearchBox placeholder={searchPlaceholder} />
          </div>
        ) : null}
      </div>

      {/* Scroll sentinel: the header switches to its compact form once this
          line reaches the top of the viewport. */}
      <div
        id="home-hero-sentinel"
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px"
      />
    </section>
  );
}
