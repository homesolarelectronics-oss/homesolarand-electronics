"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { SPRING_SOFT } from "@/lib/motion";
import { CampaignBanner } from "@/components/home/CampaignBanner";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { ProductCard } from "@/components/product/ProductCard";
import { ProductGridSkeleton } from "@/components/ui/Skeleton";
import type { Product, SiteContentData } from "@/types";

const PAGE_SIZE = 6;

export type SolarCategoryLink = {
  id: string;
  slug: string;
  name: string;
};

/**
 * The Best Selling section, branded for Solar System: the tall left banner
 * carries the Solar System category hierarchy (each entry ends with "+"), and
 * the six product cards start as the dynamic Solar System pool. Selecting a
 * category filters the cards to that category only, paginated six at a time
 * with a next/previous pair when the category holds more than six products.
 */
export function SolarBestSellingPanel({
  banner,
  categories,
  initialProducts,
}: {
  banner: SiteContentData["bestSelling"]["banner"];
  categories: SolarCategoryLink[];
  initialProducts: Product[];
}) {
  // Deep-link support: /#solar-panels opens the section already filtered. The
  // initial read happens in the state initializer (no cascading render).
  const [selectedSlug, setSelectedSlug] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    const fromHash = window.location.hash.replace("#", "");
    return fromHash && categories.some((category) => category.slug === fromHash) ? fromHash : null;
  });
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(initialProducts.length);
  const [loading, setLoading] = useState(false);

  const categoryLinks = useMemo(
    () => [
      { id: "all", slug: "", name: "Solar System Products" },
      ...categories.map((category) => ({ id: category.id, slug: category.slug, name: category.name })),
    ],
    [categories],
  );

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hasMultipleCategories = categoryLinks.length > 1;

  // Show unified nav when there are multiple categories (we know these have many products)
  // The pagination total will be updated from the API on first page change
  const showBottomNav = hasMultipleCategories;

  const loadCategory = useCallback(async (slug: string | null, targetPage: number) => {
    setLoading(true);
    try {
      // Super slugs aggregate their children, so "solar-system" lists the whole
      // department paginated.
      const query = slug ? `category=${encodeURIComponent(slug)}` : "category=solar-system";
      const response = await fetch(`/api/products?${query}&page=${targetPage}&limit=${PAGE_SIZE}`);
      const data = await response.json();
      if (data?.products) {
        setProducts(data.products);
        setTotal(typeof data.total === "number" ? data.total : data.products.length);
        setPage(typeof data.page === "number" ? data.page : targetPage);
      }
    } catch {
      // Keep the current cards visible on failure; the section stays usable.
    } finally {
      setLoading(false);
    }
  }, []);

  // When the page is opened on a category hash, load that category's page one
  // (deferred so the effect body itself performs no state updates).
  const initialSlug = selectedSlug;
  useEffect(() => {
    if (!initialSlug) return;
    const timer = setTimeout(() => void loadCategory(initialSlug, 1), 0);
    return () => clearTimeout(timer);
  }, [initialSlug, loadCategory]);

  const selectCategory = useCallback(
    (slug: string | null) => {
      setSelectedSlug(slug);
      void loadCategory(slug, 1);
    },
    [loadCategory],
  );

  const isActive = (slug: string) => selectedSlug === (slug || null);

  const hierarchyButtons = (variant: "banner" | "chips") =>
    categoryLinks.map((link) => {
      const active = isActive(link.slug);
      if (variant === "banner") {
        return (
          <button
            key={link.id}
            type="button"
            onClick={() => selectCategory(link.slug || null)}
            aria-pressed={active}
            className={`flex w-full items-center justify-between gap-2 rounded-[4px] border px-4 py-2.5 text-[13px] font-semibold transition-colors ${
              active
                ? "border-amber bg-white text-navy shadow-[0_3px_12px_rgba(0,0,0,0.25)]"
                : "border-white/40 text-white/85 hover:border-white hover:bg-white/10 hover:text-white"
            }`}
          >
            <span className="truncate">{link.name}</span>
            <span
              className={`text-[15px] font-bold leading-none ${active ? "text-amber-deep" : "text-white/60"}`}
              aria-hidden="true"
            >
              +
            </span>
          </button>
        );
      }
      return (
        <button
          key={link.id}
          type="button"
          onClick={() => selectCategory(link.slug || null)}
          aria-pressed={active}
          className={`whitespace-nowrap rounded-[4px] border px-3.5 py-2 text-[12px] font-semibold transition-colors ${
            active ? "border-amber bg-amber text-navy" : "border-line text-muted hover:border-brand hover:text-brand"
          }`}
        >
          {link.name} <span aria-hidden="true">+</span>
        </button>
      );
    });

  const goToPage = useCallback((targetPage: number) => {
    void loadCategory(selectedSlug, targetPage);
  }, [selectedSlug, loadCategory]);

  return (
    <div className="flex flex-col gap-4">
      {/* Mobile access to the same hierarchy, above the cards. */}
      <div className="lg:hidden">
        <div className="overflow-x-auto rounded-[5px] border border-line bg-white px-4 py-3">
          <div className="flex flex-nowrap gap-4">{hierarchyButtons("chips")}</div>
        </div>
      </div>

      <div className="flex flex-col gap-4 lg:min-h-[460px] lg:flex-row lg:items-stretch">
        {/* Left tall column: stretches to exactly the height of the card grid on
            its right (flex stretch), so it grows and shrinks with the six-card
            height instead of forcing its own. */}
        <div
          data-testid="solar-left-column"
          className="relative hidden lg:block lg:w-[427px] lg:shrink-0"
        >
          {/* Absolute fill keeps the category list from stretching the row (and
              the product cards): the card grid alone decides the row height. */}
          <div className="absolute inset-0 flex flex-col">
            <CampaignBanner
              banner={banner}
              tone="navy"
              className="flex-1"
              style={{ minHeight: 230 }}
            />
            <nav
              aria-label="Solar System categories"
              className="max-h-[420px] min-h-0 shrink space-y-1.5 overflow-y-auto bg-[linear-gradient(180deg,#013B78_0%,#01264E_100%)] px-8 py-6 text-white [scrollbar-width:thin]"
            >
              {hierarchyButtons("banner")}
            </nav>
          </div>
        </div>

        {/* The cards. Their height is what the left column matches. */}
        <div
          data-testid="solar-card-grid"
          className="grid flex-1 -mx-3 grid-cols-2 content-start gap-1 lg:mx-0 lg:grid-cols-3 lg:gap-5"
        >
          {loading ? (
            <ProductGridSkeleton count={PAGE_SIZE} className="contents" />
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
      </div>

      {/* Page navigation row: full-width white bar with chevrons + page number */}
      {showBottomNav && pages > 1 ? (
        <div className="flex items-center justify-center gap-4 bg-white border-t border-line px-4 py-3 lg:px-6">
          <button
            type="button"
            onClick={() => goToPage(page - 1)}
            disabled={page <= 1 || loading}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-white text-navy shadow-sm transition-colors enabled:hover:border-brand enabled:hover:text-brand enabled:hover:shadow-[0_4px_12px_rgba(11,31,58,0.12)] disabled:opacity-40 disabled:shadow-none"
            aria-label="Previous page"
          >
            <ChevronLeft className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
          </button>
          <p className="text-[12px] font-medium text-muted whitespace-nowrap">
            Page {page} of {pages}
          </p>
          <button
            type="button"
            onClick={() => goToPage(page + 1)}
            disabled={page >= pages || loading}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-amber text-navy shadow-[0_4px_12px_rgba(217,119,6,0.25)] transition-colors enabled:hover:bg-amber-deep enabled:hover:shadow-[0_6px_16px_rgba(217,119,6,0.35)] disabled:opacity-40 disabled:shadow-none"
            aria-label="Next page"
          >
            <ChevronRight className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </div>
  );
}