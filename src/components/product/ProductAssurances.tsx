import { Truck } from "lucide-react";
import { ProductIcon } from "@/components/product/ProductIcon";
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
    <section aria-label="Buying assurances" className="mt-8 border-y border-line lg:mt-10">
      {items.length ? (
        <div className={`grid gap-px bg-line ${columns}`}>
          {items.map((badge, index) => (
            <div
              key={`${badge.title}-${index}`}
              className="flex items-start gap-3 bg-white px-0 py-4 sm:px-5 sm:first:pl-0 sm:last:pr-0"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] border border-line bg-[#f7f9fb] text-navy">
                <ProductIcon name={badge.icon} className="h-[18px] w-[18px]" strokeWidth={1.7} />
              </span>
              <div className="min-w-0">
                <p className="text-[11px]! font-semibold uppercase tracking-[0.08em]! text-navy">
                  {badge.title}
                </p>
                {badge.subtitle ? (
                  <p className="mt-0.5 text-[11px]! leading-5! text-muted">{badge.subtitle}</p>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {shippingNote ? (
        <p
          className={`flex items-start gap-2 py-3 text-[11px]! leading-5! text-muted ${
            items.length ? "border-t border-line" : ""
          }`}
        >
          <Truck
            className="mt-[2px] h-3.5 w-3.5 shrink-0 text-navy"
            strokeWidth={1.7}
            aria-hidden="true"
          />
          <span>{shippingNote}</span>
        </p>
      ) : null}
    </section>
  );
}
