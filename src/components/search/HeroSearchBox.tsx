"use client";

import { useState } from "react";
import Link from "next/link";
import { BookOpen, LayoutGrid, Search } from "lucide-react";
import { SmartSearchDialog } from "@/components/search/SmartSearchDialog";

/**
 * Large landing-hero search box. Looks like a working marketplace search
 * field, and opens the existing smart-search dialog on click (same behaviour
 * as the classic header trigger).
 */
export function HeroSearchBox({
  placeholder,
  className,
}: {
  placeholder: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <div
        className={`rounded-[22px] bg-[linear-gradient(100deg,#b45309_0%,#f59e0b_45%,#dc2626_100%)] p-[2px] shadow-[0_18px_50px_rgba(180,83,9,0.16)] ${className ?? ""}`}
      >
        <div className="rounded-[20px] bg-white px-5 pb-4 pt-4 sm:px-7 sm:pb-5 sm:pt-5">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label={`${placeholder} — open search`}
            className="flex w-full items-center gap-3 text-left"
          >
            <Search className="h-5 w-5 shrink-0 text-amber-ink" strokeWidth={2.1} />
            <span className="truncate text-[16px] font-medium text-muted sm:text-[19px]">
              {placeholder}
            </span>
          </button>

          <div className="mt-4 flex flex-col gap-3 sm:mt-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] font-semibold text-navy">
              <Link
                href="/categories"
                className="inline-flex items-center gap-2 transition-colors hover:text-amber-ink"
              >
                <LayoutGrid className="h-4 w-4" strokeWidth={1.9} />
                Browse categories
              </Link>
              <span className="hidden h-4 w-px bg-line sm:inline-block" />
              <Link
                href="/guides"
                className="inline-flex items-center gap-2 transition-colors hover:text-amber-ink"
              >
                <BookOpen className="h-4 w-4" strokeWidth={1.9} />
                Buying guides
              </Link>
            </div>

            <button
              type="button"
              onClick={() => setOpen(true)}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[linear-gradient(100deg,#f59e0b_0%,#fbbf24_100%)] px-7 text-[14px] font-bold text-navy shadow-[0_8px_20px_rgba(217,119,6,0.28)] transition-[transform,box-shadow] hover:-translate-y-px hover:shadow-[0_12px_26px_rgba(217,119,6,0.38)]"
            >
              <Search className="h-4 w-4" strokeWidth={2.3} />
              Search
            </button>
          </div>
        </div>
      </div>

      <SmartSearchDialog
        open={open}
        onClose={() => setOpen(false)}
        placeholder={placeholder}
      />
    </>
  );
}
