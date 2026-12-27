import Image from "next/image";
import Link from "next/link";
import { PriceTag } from "@/components/currency/Price";
import { ArrowTailGlyph } from "@/components/product/ProductGlyphs";
import { WishlistButton } from "@/components/product/WishlistButton";
import type { Product } from "@/types";

export function RelatedProducts({
  products,
  categorySlug,
  categoryName,
}: {
  products: Product[];
  categorySlug: string;
  categoryName?: string;
}) {
  if (!products.length) return null;

  return (
    <section className="mt-14 border-t border-line pt-10 lg:mt-16" aria-label="Related products">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[12px]! font-semibold! uppercase tracking-[0.14em]! text-amber-ink">
            Related items
          </p>
          <h2 className="mt-1.5 text-[24px]! font-semibold! leading-tight! tracking-[-0.01em]! text-navy sm:text-[27px]!">
            {categoryName ? `More from ${categoryName}` : "You may also like"}
          </h2>
        </div>
        <Link
          href={`/category/${categorySlug}`}
          className="inline-flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.08em] text-navy underline decoration-line underline-offset-4 transition-colors hover:text-brand"
        >
          View all
          <ArrowTailGlyph className="h-4 w-4" strokeWidth={1.9} />
        </Link>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3.5 lg:grid-cols-4 lg:gap-5">
        {products.map((product) => {
          const image = product.images[0]?.src ?? product.image;
          return (
            <article
              key={product.id}
              className="group relative flex min-w-0 flex-col border border-line bg-white transition-colors duration-150 hover:border-ink/35"
            >
              <Link
                href={`/product/${product.slug}`}
                aria-label={product.name}
                className="relative block aspect-[4/3] overflow-hidden border-b border-line bg-white"
              >
                <Image
                  src={image}
                  alt={product.images[0]?.alt ?? product.name}
                  fill
                  sizes="(min-width: 1440px) 290px, (min-width: 1024px) 23vw, 46vw"
                  className="object-contain p-4 transition-transform duration-200 group-hover:scale-[1.02]"
                />
              </Link>

              <WishlistButton
                productId={product.id}
                productName={product.name}
                glyph="orbit"
                className="absolute right-2.5 top-2.5 z-10 flex h-9 w-9 items-center justify-center rounded-[6px] border border-line bg-white/95 text-ink transition-colors duration-150 hover:border-ink hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                iconClassName="h-[18px] w-[18px]"
              />

              <div className="flex flex-1 flex-col p-4 sm:p-5">
                <Link href={`/product/${product.slug}`} className="mb-3.5 block">
                  <p className="line-clamp-2 text-[14px]! font-semibold! leading-[1.45]! text-navy transition-colors duration-150 group-hover:text-brand sm:text-[15px]!">
                    {product.name}
                  </p>
                  {product.cardSubtitle ? (
                    <p className="mt-1.5 line-clamp-1 text-[13px]! leading-5! text-muted">
                      {product.cardSubtitle}
                    </p>
                  ) : null}
                </Link>

                <div className="mt-auto flex items-end justify-between gap-2 border-t border-line pt-3.5">
                  <PriceTag price={product.price} priceMax={product.priceMax} />
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
