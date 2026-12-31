import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { PriceTag } from "@/components/currency/Price";
import type { Product } from "@/types";

export function MarketProductsSection({
  title = "Market picks",
  subtitle = "Popular products available right now.",
  products,
}: {
  title?: string;
  subtitle?: string;
  products: Product[];
}) {
  const items = products.slice(0, 8);

  return (
    <section aria-label={title} className="mb-[30px] py-[28px]">
      <div className="mx-auto w-full max-w-[1600px] px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4 px-1">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-ink">
              Quick picks
            </p>
            <h2 className="mt-2 text-[24px] font-semibold leading-[1.1] tracking-[-0.02em] text-navy sm:text-[28px]">
              {title}
            </h2>
            <p className="mt-2 max-w-[560px] text-[13px] leading-6 text-muted sm:text-[14px]">
              {subtitle}
            </p>
          </div>
          <Link
            href="/search"
            className="hidden shrink-0 items-center gap-2 rounded-[5px] bg-navy px-4 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-navy-deep sm:inline-flex"
          >
            View all products
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>

      <div className="mx-auto mt-5 w-full max-w-[1600px]">
        <div className="-mx-0 flex gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:thin] sm:px-6 lg:px-8">
          {items.map((product) => {
            const price = product.pricing?.effectivePrice ?? product.price;
            const priceMax =
              product.priceMax && product.price != null && product.priceMax > product.price
                ? Math.max(
                    price ?? product.price,
                    product.priceMax -
                      ((product.pricing?.originalPrice ?? product.price) - (price ?? product.price)),
                  )
                : product.priceMax;

            return (
              <Link
                key={product.id}
                href={`/product/${product.slug}`}
                className="group flex w-[260px] shrink-0 flex-col rounded-[5px] bg-[#FAF8F4] p-4 transition-transform duration-200 hover:-translate-y-[2px] sm:w-[280px]"
              >
                <div className="relative aspect-square w-full overflow-hidden rounded-[5px] bg-white">
                  <Image
                    src={product.image}
                    alt={product.name}
                    fill
                    sizes="(max-width: 640px) 260px, 280px"
                    className="object-contain p-5 transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="mt-4 flex min-h-[108px] flex-1 flex-col">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
                    {product.category?.name || "Product"}
                  </p>
                  <h3 className="mt-1.5 line-clamp-2 text-[15px] font-semibold leading-6 tracking-[-0.01em] text-navy">
                    {product.cardTitle ?? product.name}
                  </h3>
                  <div className="mt-auto pt-3">
                    <PriceTag price={price} priceMax={priceMax} className="h-6! rounded-none!" />
                  </div>
                </div>
              </Link>
            );
          })}

          <Link
            href="/search"
            className="flex w-[220px] shrink-0 flex-col justify-between rounded-[5px] bg-navy p-5 text-white transition-colors hover:bg-navy-deep sm:w-[240px]"
          >
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/70">
                More to explore
              </p>
              <p className="mt-3 text-[22px] font-semibold leading-[1.15] tracking-[-0.02em]">
                Browse all products
              </p>
              <p className="mt-3 text-[13px] leading-6 text-white/75">
                Find more electronics, solar, and components in one place.
              </p>
            </div>
            <span className="mt-6 inline-flex items-center gap-2 text-[13px] font-semibold text-white">
              View all
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </Link>
        </div>

        <div className="mt-4 px-4 sm:hidden">
          <Link
            href="/search"
            className="inline-flex w-full items-center justify-center gap-2 rounded-[5px] bg-navy px-4 py-3 text-[13px] font-semibold text-white transition-colors hover:bg-navy-deep"
          >
            View all products
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
