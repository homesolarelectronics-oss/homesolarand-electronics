import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { PromoStripData } from "@/types";

/**
 * Announcement strip at the very top of the landing header. Collapses to zero
 * height once the visitor scrolls past the hero (compact header state).
 */
export function PromoStrip({
  promo,
  collapsed,
}: {
  promo: PromoStripData;
  collapsed: boolean;
}) {
  return (
    <div
      inert={collapsed}
      className={`overflow-hidden transition-[height,opacity] duration-300 ease-out ${
        collapsed ? "h-0 opacity-0" : "h-8 opacity-100 lg:h-9"
      }`}
    >
      <div className="relative h-8 overflow-hidden bg-[linear-gradient(90deg,#0b1f3a_0%,#1d4ed8_58%,#0b1f3a_100%)] text-white lg:h-9">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 hidden w-[22%] bg-[linear-gradient(115deg,transparent_0%,rgba(245,158,11,0.42)_48%,rgba(245,158,11,0.16)_100%)] lg:block"
        />
        <div className="container-page relative flex h-full items-center justify-center">
          <p className="max-w-[calc(100%-56px)] truncate text-center text-[12px] font-semibold tracking-[0.01em] text-white sm:text-[13px] lg:max-w-[calc(100%-300px)] lg:text-[14px]">
            {promo.message}
          </p>
          <Link
            href={promo.ctaHref}
            aria-label={promo.ctaLabel}
            className="absolute right-6 inline-flex shrink-0 items-center gap-1.5 text-[13px] font-bold text-white underline decoration-amber decoration-2 underline-offset-4 transition-colors hover:text-amber"
          >
            <span className="hidden max-w-[150px] truncate lg:inline">
              {promo.ctaLabel}
            </span>
            <ArrowRight className="h-4 w-4" strokeWidth={2.2} />
          </Link>
        </div>
      </div>
    </div>
  );
}
