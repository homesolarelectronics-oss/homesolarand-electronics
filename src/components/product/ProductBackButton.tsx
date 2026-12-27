"use client";

import { useRouter } from "next/navigation";
import { ChevronGlyph } from "@/components/product/ProductGlyphs";

/**
 * Large glass back control that rides above the product sheet. It returns the
 * shopper to the page they arrived from, falling back to the product category
 * when the page was opened in a fresh tab with no history.
 */
export function ProductBackButton({ fallbackHref }: { fallbackHref: string }) {
  const router = useRouter();

  const goBack = () => {
    if (typeof window === "undefined") return;
    // A payload opened in a fresh tab still reports history.length === 2 in
    // Chromium (the empty tab entry plus this page). Treat an empty referrer
    // with no prior in-app hop as a direct landing and fall back to category.
    const hasReferrer = document.referrer.length > 0;
    const hasInAppHistory = window.history.length > 2;
    if (hasReferrer || hasInAppHistory) {
      router.back();
      return;
    }
    router.replace(fallbackHref);
  };

  return (
    <button
      type="button"
      onClick={goBack}
      aria-label="Go back to the previous page"
      title="Go back"
      className="group relative flex h-[62px] w-[62px] shrink-0 items-center justify-center rounded-full border border-white/80 bg-white/40 text-navy shadow-[0_22px_50px_-16px_rgba(11,31,58,0.45),0_3px_10px_rgba(11,31,58,0.08),inset_0_1px_0_rgba(255,255,255,0.95)] backdrop-blur-2xl backdrop-saturate-150 transition-[transform,background-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:bg-white/65 hover:shadow-[0_26px_55px_-16px_rgba(11,31,58,0.5),0_4px_12px_rgba(11,31,58,0.1),inset_0_1px_0_rgba(255,255,255,1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-navy active:translate-y-0 sm:h-[70px] sm:w-[70px]"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-[5px] rounded-full border border-white/65"
      />
      <ChevronGlyph
        direction="left"
        className="relative h-8 w-8 transition-transform duration-200 group-hover:-translate-x-0.5 sm:h-9 sm:w-9"
        strokeWidth={2.1}
      />
    </button>
  );
}
