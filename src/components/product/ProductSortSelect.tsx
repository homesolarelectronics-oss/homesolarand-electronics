"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import {
  PRODUCT_SORT_OPTIONS,
  type ProductSort,
} from "@/lib/catalog/sort";

type ParamValue = string | string[] | undefined;

export function ProductSortSelect({
  value,
  path,
  params = {},
}: {
  value: ProductSort;
  path: string;
  params?: Record<string, ParamValue>;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const onChange = (next: string) => {
    const query = new URLSearchParams();
    for (const [key, raw] of Object.entries(params)) {
      if (key === "sort" || raw === undefined) continue;
      if (Array.isArray(raw)) {
        raw.filter(Boolean).forEach((item) => query.append(key, item));
      } else if (raw) {
        query.set(key, raw);
      }
    }
    if (next !== "default") query.set("sort", next);
    const search = query.toString();
    startTransition(() => {
      router.replace(search ? `${path}?${search}` : path, { scroll: false });
    });
  };

  return (
    <label className="inline-flex items-center gap-2 text-[12px] text-muted">
      <span className="shrink-0">Sort</span>
      <select
        aria-label="Sort products"
        value={value}
        disabled={isPending}
        onChange={(event) => onChange(event.target.value)}
        className="h-9 rounded-[5px] border border-line bg-white px-3 text-[12px] font-medium text-navy outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/20 disabled:cursor-wait disabled:opacity-70"
      >
        {PRODUCT_SORT_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
