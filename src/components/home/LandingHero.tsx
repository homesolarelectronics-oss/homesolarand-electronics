import { HeroCategoryTabs } from "@/components/home/HeroCategoryTabs";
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
  searchSuggestions,
  searchEnabled,
}: {
  hero: SiteContentData["hero"];
  searchPlaceholder: string;
  searchSuggestions?: string[];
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

        <HeroCategoryTabs />

        {searchEnabled ? (
          <div className="mx-auto mt-5 max-w-[1120px] lg:mt-7">
            <HeroSearchBox placeholder={searchPlaceholder} suggestions={searchSuggestions} />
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
