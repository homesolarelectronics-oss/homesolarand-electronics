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
  const items = products.slice(0, 7);

  return (
    <section aria-label={title} className="py-[25px] mb-[30px]">
      <div className="container-page">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          <div className="flex min-h-[170px] flex-col justify-between rounded-2xl border border-line bg-soft p-5 shadow-[0_4px_14px_rgba(16,24,40,0.04)]">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-ink">
                Quick picks
              </p>
              <h2 className="mt-2 text-[24px] font-semibold leading-[1.1] tracking-[-0.02em] text-navy">
                {title}
              </h2>
              <p className="mt-2 text-[13px] leading-6 text-muted">
                {subtitle}
              </p>
            </div>
            <Link
              href="/search"
              className="mt-4 inline-flex items-center gap-2 text-[13px] font-semibold text-navy transition-colors hover:text-brand"
            >
              View all products
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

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
                className="group flex min-h-[170px] items-center gap-4 rounded-2xl border border-line bg-white p-4 shadow-[0_4px_14px_rgba(16,24,40,0.04)] transition-all duration-200 hover:-translate-y-[1px] hover:shadow-[0_10px_24px_rgba(16,24,40,0.08)]"
              >
                <div className="relative h-[88px] w-[88px] shrink-0 overflow-hidden rounded-xl bg-soft">
                  <Image
                    src={product.image}
                    alt={product.name}
                    fill
                    sizes="88px"
                    className="object-contain p-2 transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
                    {product.category?.name || "Product"}
                  </p>
                  <h3 className="mt-1 line-clamp-2 text-[15px] font-semibold leading-6 tracking-[-0.01em] text-navy">
                    {product.cardTitle ?? product.name}
                  </h3>
                  <div className="mt-2">
                    <PriceTag price={price} priceMax={priceMax} className="h-6! rounded-none!" />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
