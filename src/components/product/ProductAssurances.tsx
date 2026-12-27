import { ProductIcon } from "@/components/product/ProductIcon";
import { RouteEmblemGlyph } from "@/components/product/ProductGlyphs";
import type { TrustBadge } from "@/types";

/**
 * Quiet, document-style assurance strip under the product hero. Reuses the
 * store's shipping trust badges so the storefront keeps a single source of
 * truth for delivery promises.
 */
export function ProductAssurances({
  badges,
  shippingNote,
}: {
  badges: TrustBadge[];
  shippingNote?: string;
}) {
  const items = badges.filter((badge) => badge.title?.trim()).slice(0, 4);
  if (!items.length && !shippingNote) return null;

  const columns =
    items.length >= 4
      ? "sm:grid-cols-2 lg:grid-cols-4"
      : items.length === 3
        ? "sm:grid-cols-3"
        : items.length === 2
          ? "sm:grid-cols-2"
          : "grid-cols-1";

  return (
    <section aria-label="Buying assurances" className="mt-10 border-y border-line lg:mt-12">
      {items.length ? (
        <div className={`grid gap-px bg-line ${columns}`}>
          {items.map((badge, index) => (
            <div
              key={`${badge.title}-${index}`}
              className="flex items-start gap-3.5 bg-white px-0 py-5 sm:px-5 sm:first:pl-0 sm:last:pr-0"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[6px] border border-line bg-[#f7f9fb] text-navy">
                <ProductIcon name={badge.icon} className="h-[22px] w-[22px]" strokeWidth={1.65} />
              </span>
              <div className="min-w-0">
                <p className="text-[13px]! font-semibold! uppercase leading-5! tracking-[0.08em]! text-navy">
                  {badge.title}
                </p>
                {badge.subtitle ? (
                  <p className="mt-1 text-[14px]! leading-6! text-muted">{badge.subtitle}</p>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {shippingNote ? (
        <p
          className={`flex items-start gap-2.5 py-4 text-[14px]! leading-6! text-muted ${
            items.length ? "border-t border-line" : ""
          }`}
        >
          <RouteEmblemGlyph
            className="mt-[3px] h-[18px] w-[18px] shrink-0 text-navy"
            strokeWidth={1.65}
          />
          <span>{shippingNote}</span>
        </p>
      ) : null}
    </section>
  );
}
