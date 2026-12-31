"use client";

import { useEffect, useState } from "react";
import { ProductCard } from "@/components/product/ProductCard";
import type { Product } from "@/types";

/**
 * Client-rendered strip of products this visitor opened before. Fetched after
 * mount so the product page stays cacheable and privacy headers are honoured
 * by the API route.
 */
export function RecentlyViewed({ excludeProductId }: { excludeProductId?: string }) {
  const [products, setProducts] = useState<Product[]>([]);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (excludeProductId) params.set("exclude", excludeProductId);
    const query = params.toString();
    void fetch(`/api/recently-viewed${query ? `?${query}` : ""}`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return null;
        return (await response.json()) as { products?: Product[] };
      })
      .then((payload) => {
        if (!active || !payload || !Array.isArray(payload.products)) return;
        setProducts(payload.products);
      })
      .catch(() => {
        // Nothing to show when history is unavailable.
      });
    return () => {
      active = false;
    };
  }, [excludeProductId]);

  if (!products.length) return null;

  return (
    <section className="mt-14 border-t border-line pt-10 lg:mt-16" aria-label="Recently viewed products">
      <div>
        <p className="font-mono text-[12px]! font-semibold! uppercase tracking-[0.14em]! text-amber-ink">
          Your history
        </p>
        <h2 className="mt-1.5 text-[24px]! font-semibold! leading-tight! tracking-[-0.01em]! text-navy sm:text-[27px]!">
          Recently viewed
        </h2>
      </div>
      <div className="mt-6 grid grid-cols-2 gap-3.5 lg:grid-cols-4 lg:gap-5">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
}
