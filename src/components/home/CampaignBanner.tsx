import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { CSSProperties } from "react";
import type { SiteContentData } from "@/types";

export function CampaignBanner({
  banner,
  tone,
  className = "",
  style,
  noImage = false,
}: {
  banner: SiteContentData["bestSelling"]["banner"];
  tone: "navy" | "blue";
  className?: string;
  /** Inline styles win over the class-based min height (used when the banner must stretch). */
  style?: CSSProperties;
  /** When true, renders a clean white banner without the background image (used for narrow side banners). */
  noImage?: boolean;
}) {
  const eyebrow = banner.eyebrow;
  const title = banner.title;
  const titleLight = banner.titleLight;
  const ctaLabel = banner.cta.label;

  if (noImage) {
    return (
      <Link
        href={banner.cta.href}
        style={style}
        className={`group flex flex-col items-start justify-start overflow-hidden p-6 sm:p-8 text-ink bg-white border border-line rounded-xl shadow-sm ${className}`}
      >
        <p className="text-[11px] font-medium tracking-[0.12em] text-muted">{eyebrow}</p>
        <h3 className="mt-3 text-[22px] font-semibold leading-[1.05] tracking[-0.02em] sm:text-[26px]">
          {title}
          <span className="mt-1 block font-light normal-case tracking-normal">{titleLight}</span>
        </h3>
        <span className="mt-6 inline-flex h-9 items-center justify-center gap-2 rounded-[5px] border border-brand px-5 text-[10px] font-semibold tracking-[0.12em] text-white bg-brand transition-colors group-hover:bg-brand-deep group-hover:border-brand group-hover:-translate-y-px group-hover:shadow-[0_6px_14px_rgba(255,107,26,0.25)]">
          {ctaLabel}
          <ArrowRight className="h-3 w-3" />
        </span>
      </Link>
    );
  }

  return (
    <Link
      href={banner.cta.href}
      style={style}
      className={`group relative flex min-h-[520px] flex-col justify-start overflow-hidden p-8 text-white ${
        tone === "navy"
          ? "bg-[linear-gradient(145deg,#111111_0%,#1a1a1a_100%)]"
          : "bg-[linear-gradient(180deg,#111111_0%,#111111_100%)]"
      } ${className}`}
    >
      <Image
        src={banner.image}
        alt={title}
        fill
        sizes="(min-width: 1440px) 430px, 40vw"
        className="object-cover object-bottom opacity-70"
      />
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(17,17,17,0.94)_0%,rgba(17,17,17,0.82)_46%,rgba(17,17,17,0.12)_100%)]" />
      <div className="relative z-10">
        <p className="text-[11px] font-medium tracking-[0.12em] text-white/75">{eyebrow}</p>
        <h3 className="mt-3 text-[28px] font-semibold leading-[1.05] tracking[-0.02em] lg:text-[31px]">
          {title}
          <span className="mt-1 block font-light normal-case tracking-normal">{titleLight}</span>
        </h3>
        <span className="mt-7 inline-flex h-10 items-center justify-center gap-2 rounded-full border border-brand/20 px-6 text-[10px] font-semibold tracking-[0.12em] text-white bg-brand transition-colors group-hover:bg-brand-deep group-hover:border-brand group-hover:-translate-y-px group-hover:shadow-[0_8px_20px_rgba(255,107,26,0.3)]">
          {ctaLabel}
          <ArrowRight className="h-3 w-3" />
        </span>
      </div>
    </Link>
  );
}
