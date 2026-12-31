"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Expand, X } from "lucide-react";
import { Price } from "@/components/currency/Price";
import { SPRING_LAYOUT, SPRING_SOFT } from "@/lib/motion";
import { useMounted } from "@/lib/use-mounted";

export type QuickViewDetail = {
  id: string;
  slug: string;
  name: string;
  image: string;
  price: number | null;
  description: string;
  categoryName: string;
  categorySlug: string;
  stock: number;
  badge?: string | null;
};

/**
 * Shared-element wrapper: the product card and its detail panel share a
 * layoutId, so opening "Quick view" morphs the card in place into the panel
 * and closing returns it to its grid slot with spring physics.
 */
export function ExpandableProductCard({
  detail,
  children,
}: {
  detail: QuickViewDetail;
  children: ReactNode;
}) {
  const uid = useId().replace(/:/g, "");
  const layoutId = `product-card-${detail.id}-${uid}`;
  const [open, setOpen] = useState(false);
  const mounted = useMounted();

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <>
      <motion.div
        layout
        layoutId={layoutId}
        transition={SPRING_LAYOUT}
        className="relative h-full"
      >
        <button
          type="button"
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            setOpen(true);
          }}
          aria-label={`Quick view ${detail.name}`}
          title="Quick view"
          className="absolute right-2 top-2 z-20 inline-flex h-8 w-8 items-center justify-center rounded-full border border-line/80 bg-white/90 text-navy opacity-0 shadow-[0_4px_14px_rgba(11,31,58,0.14)] backdrop-blur transition-[opacity,transform] duration-150 hover:scale-105 hover:text-brand focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand group-hover:opacity-100 pointer-coarse:opacity-100"
        >
          <Expand className="h-[15px] w-[15px]" strokeWidth={2} aria-hidden="true" />
        </button>
        {children}
      </motion.div>

      {mounted
        ? createPortal(
            <AnimatePresence>
              {open ? (
                <div className="fixed inset-0 z-[85] flex items-start justify-center overflow-y-auto p-4 pt-6 sm:items-center sm:pt-4">
                  <motion.button
                    type="button"
                    aria-label="Close quick view"
                    onClick={() => setOpen(false)}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.18 }}
                    className="fixed inset-0 cursor-default bg-navy-deep/50 backdrop-blur-sm"
                  />
                  <motion.div
                    layoutId={layoutId}
                    transition={SPRING_SOFT}
                    role="dialog"
                    aria-modal="true"
                    aria-label={`${detail.name} quick view`}
                    className="relative z-10 my-auto w-full max-w-[760px] overflow-hidden rounded-[5px] border border-line bg-white shadow-[0_30px_80px_rgba(11,31,58,0.32)]"
                  >
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      aria-label="Close quick view"
                      className="absolute right-3 top-3 z-20 flex h-9 w-9 items-center justify-center rounded-[5px] border border-line bg-white/95 text-navy transition-colors hover:border-brand hover:text-brand"
                    >
                      <X className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    </button>
                    <div className="grid gap-0 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                      <div className="relative aspect-square overflow-hidden bg-white sm:aspect-auto sm:min-h-[320px]">
                        <Image
                          src={detail.image}
                          alt={detail.name}
                          fill
                          sizes="(min-width: 640px) 380px, 90vw"
                          className="object-contain p-5"
                        />
                      </div>
                      <div className="flex flex-col p-5 sm:p-7">
                        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted">
                          {detail.categoryName}
                        </p>
                        <h2 className="mt-2 text-[22px]! font-semibold! leading-[1.2]! text-navy">
                          {detail.name}
                        </h2>
                        <p className="mt-3 line-clamp-3 text-[14px]! leading-6! text-muted">
                          {detail.description || "Quality product from our catalogue."}
                        </p>
                        <div className="mt-5 flex flex-wrap items-center gap-3">
                          <Price
                            value={detail.price}
                            className="text-[22px] font-bold leading-none text-ink"
                          />
                          <span
                            className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] ${
                              detail.stock > 0
                                ? "bg-success-pale text-success"
                                : "bg-danger-pale text-danger"
                            }`}
                          >
                            {detail.stock > 0
                              ? `${detail.stock} in stock`
                              : "Out of stock"}
                          </span>
                        </div>
                        <div className="mt-auto flex flex-col gap-2 pt-6 sm:flex-row">
                          <Link
                            href={`/product/${detail.slug}`}
                            onClick={() => setOpen(false)}
                            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-[5px] bg-navy px-5 text-[13px] font-semibold text-white transition-colors hover:bg-navy-deep"
                          >
                            View full details
                            <ArrowRight className="h-4 w-4" aria-hidden="true" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => setOpen(false)}
                            className="inline-flex h-11 items-center justify-center rounded-[5px] border border-line px-5 text-[13px] font-semibold text-ink transition-colors hover:border-navy"
                          >
                            Close
                          </button>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                </div>
              ) : null}
            </AnimatePresence>,
            document.body,
          )
        : null}
    </>
  );
}
