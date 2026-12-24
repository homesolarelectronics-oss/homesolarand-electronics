"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, LayoutGrid, Search } from "lucide-react";
import { SmartSearchDialog } from "@/components/search/SmartSearchDialog";

const SUGGESTION_INTERVAL_MS = 3000;

/**
 * Large landing-hero search box. Looks like a working marketplace search
 * field, and opens the existing smart-search dialog on click (same behaviour
 * as the classic header trigger). Its prompt rotates through real catalogue
 * product names every three seconds: "Are you looking for …?". Each name is
 * typed out with a typewriter effect before moving to the next one.
 */
export function HeroSearchBox({
  placeholder,
  suggestions = [],
  className,
}: {
  placeholder: string;
  suggestions?: string[];
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [suggestionIndex, setSuggestionIndex] = useState(0);

  useEffect(() => {
    if (suggestions.length <= 1) return;
    const timer = window.setInterval(() => {
      setSuggestionIndex((current) => (current + 1) % suggestions.length);
    }, SUGGESTION_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [suggestions.length]);

  const activeSuggestion =
    suggestions.length > 0 ? suggestions[suggestionIndex % suggestions.length] : null;
  const typewriterTarget = activeSuggestion ? `${activeSuggestion}?` : "";

  return (
    <>
      <div
        className={`rounded-[22px] bg-[linear-gradient(100deg,#b45309_0%,#f59e0b_45%,#dc2626_100%)] p-[2px] shadow-[0_18px_50px_rgba(180,83,9,0.16)] ${className ?? ""}`}
      >
        <div className="rounded-[20px] bg-white px-5 pb-4 pt-4 sm:px-7 sm:pb-5 sm:pt-5">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="flex w-full items-center gap-3 text-left"
          >
            <Search className="h-5 w-5 shrink-0 text-amber-ink" strokeWidth={2.1} aria-hidden="true" />
            {activeSuggestion ? (
              <span className="flex min-w-0 flex-1 items-baseline gap-1.5 truncate text-[15px] font-medium text-muted sm:text-[18px]">
                <span className="shrink-0">Are you looking for</span>
                <span className="flex min-w-0 items-baseline">
                  <HeroTypewriter key={typewriterTarget} text={typewriterTarget} />
                </span>
              </span>
            ) : (
              <span className="truncate text-[16px] font-medium text-muted sm:text-[19px]">
                {placeholder}
              </span>
            )}
            <span className="sr-only"> — open search</span>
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

/**
 * Types one rotating product hint out character by character. Remounted via
 * `key` whenever the active suggestion changes, so each name starts fresh.
 */
function HeroTypewriter({ text }: { text: string }) {
  const [length, setLength] = useState(0);

  useEffect(() => {
    if (!text) return;
    // Finish typing comfortably inside the 3-second rotation window.
    const delay = Math.max(16, Math.min(90, Math.floor(1700 / text.length)));
    let nextLength = 0;
    const timer = window.setInterval(() => {
      nextLength += 1;
      setLength(nextLength);
      if (nextLength >= text.length) window.clearInterval(timer);
    }, delay);
    return () => window.clearInterval(timer);
  }, [text]);

  return (
    <>
      <span className="truncate font-semibold text-navy/70">{text.slice(0, length)}</span>
      <span
        aria-hidden="true"
        className="hero-typewriter-caret ml-0.5 inline-block h-[1.05em] w-[2px] shrink-0 translate-y-[0.12em] bg-navy/35"
      />
    </>
  );
}
