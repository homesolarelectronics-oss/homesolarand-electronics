"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ArrowUpDown } from "lucide-react";
import { ProductCard } from "@/components/product/ProductCard";
import { SPRING_LAYOUT } from "@/lib/motion";
import type { Product } from "@/types";

type SortKey = "relevance" | "price-asc" | "price-desc" | "name-asc";

function effectivePrice(product: Product): number | null {
  return product.pricing?.effectivePrice ?? product.price;
}

/**
 * Search result grid with client-side sorting. Items are keyed motion
 * elements, so reordering animates via layout springs instead of jumping.
 */
export function SortableProductGrid({ products }: { products: Product[] }) {
  const [sort, setSort] = useState<SortKey>("relevance");

  const sorted = useMemo(() => {
    if (sort === "relevance") return products;
    const copy = [...products];
    switch (sort) {
      case "price-asc":
        copy.sort((a, b) => {
          const pa = effectivePrice(a);
          const pb = effectivePrice(b);
          if (pa == null && pb == null) return 0;
          if (pa == null) return 1;
          if (pb == null) return -1;
          return pa - pb;
        });
        break;
      case "price-desc":
        copy.sort((a, b) => {
          const pa = effectivePrice(a);
          const pb = effectivePrice(b);
          if (pa == null && pb == null) return 0;
          if (pa == null) return 1;
          if (pb == null) return -1;
          return pb - pa;
        });
        break;
      case "name-asc":
        copy.sort((a, b) => a.name.localeCompare(b.name));
        break;
    }
    return copy;
  }, [products, sort]);

  return (
    <div>
      <div className="mt-4 flex items-center justify-end gap-2">
        <label htmlFor="search-sort" className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted">
          <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
          Sort
        </label>
        <select
          id="search-sort"
          value={sort}
          onChange={(event) => setSort(event.target.value as SortKey)}
          className="h-9 rounded-[6px] border border-line bg-white px-2.5 text-[12px] font-medium text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
        >
          <option value="relevance">Relevance</option>
          <option value="price-asc">Price: low to high</option>
          <option value="price-desc">Price: high to low</option>
          <option value="name-asc">Name: A–Z</option>
        </select>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-9 lg:grid-cols-3 xl:grid-cols-4">
        {sorted.map((product) => (
          <motion.div
            key={product.id}
            layout
            transition={SPRING_LAYOUT}
            className="h-full"
          >
            <ProductCard product={product} />
          </motion.div>
        ))}
      </div>
    </div>
  );
}
