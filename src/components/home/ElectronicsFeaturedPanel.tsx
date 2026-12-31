"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { SPRING_SOFT } from "@/lib/motion";
import { CampaignBanner } from "@/components/home/CampaignBanner";
import { ProductCard } from "@/components/product/ProductCard";
import { ProductGridSkeleton } from "@/components/ui/Skeleton";
import type { Product, SiteContentData } from "@/types";

const PAGE_SIZE = 12;

export type ElectronicsCategoryLink = {
  id: string;
  slug: string;
  name: string;
};

/**
 * Featured section (Electronics): single white container.
 * Left: 12 product cards (4 columns). Right: narrow white banner alone + categories.
 * Bottom action row: small grey rounded button [5px] with nine-dot menu + "View all Electronics" + arrow.
 */
export function ElectronicsFeaturedPanel({
  banner,
  categories,
  initialProducts,
}: {
  banner?: SiteContentData["featured"]["banner"];
  categories: ElectronicsCategoryLink[];
  initialProducts: Product[];
}) {
  const [selectedSlug, setSelectedSlug] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    const fromHash = window.location.hash.replace("#", "");
    return fromHash && categories.some((category) => category.slug === fromHash) ? fromHash : "";
  });
  const [products, setProducts] = useState<Product[]>(initialProducts.slice(0, PAGE_SIZE));
  const [loading, setLoading] = useState(false);

  const categoryLinks = useMemo(
    () => [
      { id: "all", slug: "", name: "All Electronics" },
      ...categories.map((category) => ({ id: category.id, slug: category.slug, name: category.name })),
    ],
    [categories],
  );

  const isActive = (slug: string) => selectedSlug === slug;

  const loadCategory = useCallback(async (slug: string | null) => {
    setLoading(true);
    try {
      const query = slug ? `category=${encodeURIComponent(slug)}` : "category=electronics";
      const response = await fetch(`/api/products?${query}&limit=${PAGE_SIZE}`);
      const data = await response.json();
      if (data?.products) {
        setProducts(data.products.slice(0, PAGE_SIZE));
      }
    } catch {
      // Keep the current cards visible on failure.
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => void loadCategory(selectedSlug), 0);
    return () => clearTimeout(timer);
  }, [selectedSlug, loadCategory]);

  const selectCategory = useCallback(
    (slug: string) => {
      setSelectedSlug(slug);
      void loadCategory(slug);
    },
    [loadCategory],
  );

  return (
    <section className="flex flex-col gap-3 sm:gap-4">
      {/* Section header. */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div className="flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">
            Featured
          </p>
          <h2 className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-ink sm:text-[26px]">
            Electronics
          </h2>
        </div>
        <button
          type="button"
          className="inline-flex items-center gap-2 rounded-full border border-line bg-white text-[11px] font-medium text-ink transition-colors hover:bg-brand hover:text-white hover:border-brand px-3 py-1.5 sm:px-3.5 lg:px-4 lg:py-2"
          onClick={() => {
            if (selectedSlug) {
              window.location.hash = selectedSlug;
            }
          }}
        >
          Shop Electronics Products <span aria-hidden="true">→</span>
        </button>
      </div>

      {/* Main container: white background, soft rounded corners (no pill/circle). */}
      <div className="border-y border-line bg-white shadow-sm lg:rounded-xl lg:border">
        <div className="flex flex-col lg:flex-row">
          {/* Left: product cards grid (12 cards, 4 columns) — no bg. */}
          <div className="min-w-0 flex-1 p-0 lg:p-6">
            <div
              data-testid="electronics-card-grid"
              className="grid grid-cols-2 gap-x-2 gap-y-3 sm:gap-x-3 sm:gap-y-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-5"
            >
              {loading ? (
                <ProductGridSkeleton count={12} className="contents" />
              ) : (
                products.map((product) => (
                  <motion.div
                    key={product.id}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={SPRING_SOFT}
                    className="h-full"
                  >
                    <ProductCard product={product} />
                  </motion.div>
                ))
              )}
            </div>

            {/* Bottom action row: small grey rounded button [5px] with nine-dot menu + View all + arrow. */}
            <div className="mt-3 flex justify-center pb-3 sm:mt-4 lg:pb-0">
              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-[5px] border border-line bg-white px-4 py-2 text-[12px] font-medium text-ink shadow-sm transition-colors hover:bg-tile hover:text-brand hover:border-brand"
                onClick={() => {
                  setSelectedSlug("");
                  void loadCategory("");
                }}
              >
                {/* Nine-dot hamburger menu icon */}
                <span className="flex h-[16px] w-[16px] flex-col gap-1.5">
                  {[1, 2, 3].map((row) => (
                    <span
                      key={row}
                      className="flex h-[1.5px] w-5 items-center gap-1.5 bg-ink transition-transform duration-200"
                    >
                      {[1, 2, 3].map((dot) => (
                        <div key={dot} className="h-[1.5px] w-[1.5px] rounded-full bg-ink" />
                      ))}
                    </span>
                  ))}
                </span>
                <span className="font-semibold">View all Electronics</span>
                <span className="h-4 w-4 flex items-center justify-center text-muted">
                  <span className="h-[1.5px] w-4 bg-ink" />
                </span>
              </button>
            </div>
          </div>

          {/* Right: narrow white banner alone + category checkbox list. */}
          <div className="border-t border-line p-3 sm:p-4 lg:w-[320px] lg:shrink-0 lg:border-l lg:border-t-0 lg:p-6">
            <div>
              <CampaignBanner banner={banner!} tone="blue" noImage className="mb-3 sm:mb-4 lg:mb-6" />
              <nav aria-label="Electronics categories" className="-mx-1 flex flex-row gap-1.5 overflow-x-auto sm:gap-2 px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0 lg:pb-0">
                {categoryLinks.map((link) => (
                  <label
                    key={link.id}
                    className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-line bg-white px-2.5 py-1.5 sm:px-3 text-sm font-medium transition-colors cursor-pointer group hover:bg-brand/5 lg:w-full lg:border-transparent lg:bg-transparent lg:px-3 lg:py-2"
                  >
                    <input
                      type="checkbox"
                      checked={isActive(link.slug)}
                      onChange={() => selectCategory(link.slug)}
                      className="rounded border-brand text-brand bg-white accent-brand focus:ring-2 focus:ring-brand/20"
                      aria-label={link.name}
                    />
                    <span className="truncate">{link.name}</span>
                  </label>
                ))}
              </nav>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
