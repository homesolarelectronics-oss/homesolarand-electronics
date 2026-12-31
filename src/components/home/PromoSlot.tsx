"use client";

import { useEffect, useState } from "react";
import { MarketplaceShowcase } from "@/components/home/marketplace/MarketplaceShowcase";
import { Skeleton } from "@/components/ui/Skeleton";
import { Reveal } from "@/components/ui/Reveal";
import type { MarketplaceShowcaseData } from "@/lib/marketplace-showcase";

/**
 * The marketplace showcase section under the hero - always shown.
 * Fetches data from API to avoid static generation issues.
 */
export function PromoSlot() {
  const [data, setData] = useState<MarketplaceShowcaseData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/marketplace-showcase")
      .then((res) => res.json())
      .then((data) => {
        setData(data);
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <Reveal key="promo-slot-loading" delay={20}>
        <div className="container-page py-5 lg:py-6" aria-hidden="true">
          <Skeleton className="mb-3 h-[42px] rounded-full" />
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-[22%_repeat(3,minmax(0,1fr))_1.5fr] lg:gap-4">
            <div className="h-[380px] overflow-hidden rounded-full border border-line bg-white p-4 md:col-span-2 lg:col-span-1">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="mt-4 h-[210px] w-full" />
              <Skeleton className="mt-4 h-5 w-4/5" />
              <Skeleton className="mt-2 h-3.5 w-3/5" />
            </div>
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="h-[380px] overflow-hidden rounded-full border border-line bg-white p-4">
                <Skeleton className="h-[210px] w-full" />
                <Skeleton className="mt-4 h-4 w-5/6" />
                <Skeleton className="mt-2 h-4 w-1/2" />
                <Skeleton className="mt-5 h-8 w-28 rounded-full" />
              </div>
            ))}
            <div className="h-[380px] overflow-hidden rounded-full border border-line bg-white p-4">
              <Skeleton className="h-5 w-1/2" />
              <div className="mt-4 space-y-3">
                {Array.from({ length: 6 }).map((_, index) => (
                  <Skeleton key={index} className="h-9 w-full" />
                ))}
              </div>
            </div>
          </div>
        </div>
      </Reveal>
    );
  }

  if (!data) return null;

  return (
    <Reveal key="promo-slot-data" delay={20}>
      <MarketplaceShowcase data={data} />
    </Reveal>
  );
}