"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import { HOME_CATEGORY_COUNT, shuffleCategories } from "@/lib/categories";
import type { Category } from "@/types";

const ROTATE_MS = 60_000;
const COUNT = HOME_CATEGORY_COUNT;

export function Categories({ categories }: { categories: Category[] }) {
  const [pool, setPool] = useState<Category[]>(categories);
  const [start, setStart] = useState(0);
  const poolRef = useRef(categories);

  const replacePool = useCallback((next: Category[]) => {
    poolRef.current = next;
    setPool(next);
    setStart((current) => (next.length ? current % next.length : 0));
  }, []);

  // Keep the first render deterministic for hydration, then shuffle the deck.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    replacePool(shuffleCategories(categories));
  }, [categories, replacePool]);

  const total = pool.length;
  const safeStart = total ? ((start % total) + total) % total : 0;

  const visible = useMemo(() => {
    if (!total) return [];
    return Array.from(
      { length: Math.min(COUNT, total) },
      (_, index) => pool[(safeStart + index) % total],
    );
  }, [pool, safeStart, total]);

  const canPage = total > COUNT;

  const step = useCallback((direction: -1 | 1, length = poolRef.current.length) => {
    if (length <= COUNT) return;
    setStart((current) => (((current + direction * COUNT) % length) + length) % length);
  }, []);

  useEffect(() => {
    let active = true;
    let rotating = false;

    const rotate = async () => {
      if (!active || rotating) return;
      rotating = true;

      let nextPool = poolRef.current;
      try {
        const response = await fetch("/api/categories");
        if (response.ok) {
          const data = (await response.json()) as { categories?: Category[] };
          if (Array.isArray(data.categories)) {
            nextPool = shuffleCategories(
              data.categories.filter((category) => category.showOnHome),
            );
          }
        }
      } catch {
        // Keep rotating the last known categories if the refresh fails.
      } finally {
        rotating = false;
      }

      if (!active) return;

      replacePool(nextPool);
      step(1, nextPool.length);
    };

    const timer = window.setInterval(() => {
      void rotate();
    }, ROTATE_MS);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [replacePool, step]);

  if (!visible.length) return null;

  const arrowClass =
    "absolute top-1/2 z-10 hidden h-14 w-14 -translate-y-1/2 items-center justify-center rounded-full border border-white/60 bg-white/30 text-navy shadow-[0_8px_24px_rgba(11,31,58,0.18)] backdrop-blur-md transition-[background-color,transform] duration-200 hover:z-50 hover:scale-105 hover:bg-white/60 focus-visible:z-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand group-hover/categories:z-50 lg:flex";

  return (
    <section aria-label="Browse categories">
      <div className="group/categories container-page relative">
        <div className="grid grid-cols-1 gap-[22px] sm:grid-cols-2 lg:grid-cols-4">
          {visible.map((category) => (
            <motion.article
              key={category.id}
              whileTap={{ scale: 0.96, rotateX: 5 }}
              transition={{ type: "spring", stiffness: 400, damping: 17 }}
              className="group relative h-[200px] sm:h-[280px] overflow-hidden rounded-[24px] bg-white transition-all duration-300 hover:shadow-[0_12px_32px_rgba(11,31,58,0.12)]"
            >
              <Link
                href={`/category/${category.slug}`}
                aria-label={category.name}
                className="absolute inset-0 block"
              >
                <Image
                  src={category.image}
                  alt={category.name}
                  fill
                  sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                  className="object-contain p-2 sm:p-3 transition-transform duration-300 group-hover:scale-[1.02]"
                />
              </Link>
              <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(7,21,39,0)_20%,rgba(7,21,39,0.6)_60%,rgba(7,21,39,0.95)_100%)]" />
              <div className="absolute inset-x-0 bottom-0 p-3 sm:p-4">
                <h3 className="line-clamp-2 text-[18px]! font-semibold! leading-tight! tracking-[-0.02em]! text-white sm:text-[22px]!">
                  <Link
                    href={`/category/${category.slug}`}
                    className="transition-colors hover:text-amber"
                  >
                    {category.name}
                  </Link>
                </h3>
                <p className="mt-1 line-clamp-2 text-[13px]! leading-snug! text-white/85 sm:text-[14px]!">
                  {category.description}
                </p>
                <div className="mt-2 flex justify-end">
                  <Link
                    href={`/search?q=${encodeURIComponent(category.name)}`}
                    className="category-view-all inline-flex items-center gap-1.5 rounded-[6px] border border-white/25 bg-white px-3 py-1 text-[11px] font-semibold text-navy transition-colors"
                  >
                    View all {category.name}
                    <ArrowUpRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            </motion.article>
          ))}
        </div>

        {canPage ? (
          <>
            <button
              type="button"
              onClick={() => step(-1)}
              aria-label="Show previous categories"
              className={`${arrowClass} left-3`}
            >
              <ChevronLeft className="h-7 w-7" strokeWidth={2.2} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => step(1)}
              aria-label="Show next categories"
              className={`${arrowClass} right-3`}
            >
              <ChevronRight className="h-7 w-7" strokeWidth={2.2} aria-hidden="true" />
            </button>
          </>
        ) : null}
      </div>
    </section>
  );
}
