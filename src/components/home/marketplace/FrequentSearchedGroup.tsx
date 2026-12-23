"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { FrequentCard } from "@/components/home/marketplace/FrequentCard";
import type { ShowcaseFrequentItem } from "@/lib/marketplace-showcase";

const PAGE_SIZE = 3;

/**
 * Paged "Frequently searched" cards: always shows three cards in one row and
 * uses the edge chevrons to reveal the next three from the fetched pool.
 */
export function FrequentSearchedGroup({ items }: { items: ShowcaseFrequentItem[] }) {
  const [page, setPage] = useState(0);
  const pageCount = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const safePage = page % pageCount;
  const visible = items.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);
  const canPage = items.length > PAGE_SIZE;

  const go = (direction: -1 | 1) => {
    setPage((current) => (current + direction + pageCount) % pageCount);
  };

  return (
    <div className="group/frequent relative order-3 min-w-0 md:order-none md:w-[744px] md:shrink-0 lg:w-auto">
      <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 md:grid md:h-full md:grid-cols-3 md:gap-3 md:overflow-visible md:pb-0 lg:gap-4">
        {visible.map((item) => (
          <div
            key={item.href}
            className="w-[240px] shrink-0 snap-start md:w-auto md:min-w-0 md:shrink"
          >
            <FrequentCard item={item} />
          </div>
        ))}
      </div>

      {canPage ? (
        <>
          <button
            type="button"
            onClick={() => go(-1)}
            aria-label="Show previous three products"
            className="absolute left-1 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-white text-navy shadow-[0_6px_18px_rgba(11,31,58,0.18)] transition-[opacity,background-color,color] duration-200 hover:bg-navy hover:text-white md:focus-visible:opacity-100 md:pointer-events-none md:opacity-0 md:group-hover/frequent:pointer-events-auto md:group-hover/frequent:opacity-100 lg:left-2"
          >
            <ChevronLeft className="h-5 w-5" strokeWidth={2.3} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => go(1)}
            aria-label="Show next three products"
            className="absolute right-1 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-white text-navy shadow-[0_6px_18px_rgba(11,31,58,0.18)] transition-[opacity,background-color,color] duration-200 hover:bg-navy hover:text-white md:focus-visible:opacity-100 md:pointer-events-none md:opacity-0 md:group-hover/frequent:pointer-events-auto md:group-hover/frequent:opacity-100 lg:right-2"
          >
            <ChevronRight className="h-5 w-5" strokeWidth={2.3} aria-hidden="true" />
          </button>
        </>
      ) : null}
    </div>
  );
}
