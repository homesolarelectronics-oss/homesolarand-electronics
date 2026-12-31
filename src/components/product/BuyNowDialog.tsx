"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Price } from "@/components/currency/Price";
import {
  AddGlyph,
  CrossGlyph,
  FacetMarkGlyph,
  SubtractGlyph,
} from "@/components/product/ProductGlyphs";
import type { Product } from "@/types";

type BuyNowDialogProps = {
  product: Product;
  /** `null` closes the dialog; the ref keeps the last value for the exit transition. */
  open: boolean;
  onClose: () => void;
  /** Variant label shown under the product name, when one was chosen. */
  colorLabel?: string;
  sizeLabel?: string;
  variantSku?: string | null;
  /** Quantity already placed in the cart when the dialog opened. */
  initialQuantity: number;
};

/**
 * Shown after a Buy Now click. Confirms the purchase, shows the product
 * details with a quantity stepper, then hands off to the checkout address step.
 */
export function BuyNowDialog({
  product,
  open,
  onClose,
  colorLabel,
  sizeLabel,
  variantSku,
  initialQuantity,
}: BuyNowDialogProps) {
  const [quantity, setQuantity] = useState(initialQuantity);
  const [syncing, setSyncing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const restoreOverflow = useRef<string | null>(null);

  // Reset the stepper when the dialog opens for a fresh purchase.
  const [openState, setOpenState] = useState(open);
  if (open !== openState) {
    setOpenState(open);
    if (open) {
      setQuantity(initialQuantity);
      setNotice(null);
    }
  }

  useEffect(() => {
    if (!open) return;
    restoreOverflow.current = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      if (restoreOverflow.current !== null) {
        document.body.style.overflow = restoreOverflow.current;
      }
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const stock = product.stock;
  const image = product.images[0]?.src ?? product.image;
  const unitPrice = product.price ?? 0;
  const maxReached = quantity >= stock;
  const minReached = quantity <= 1;

  const applyQuantity = async (next: number) => {
    const clamped = Math.min(Math.max(next, 1), Math.max(stock, 1));
    if (clamped === quantity) return;
    const previous = quantity;
    setQuantity(clamped);
    setNotice(null);
    setSyncing(true);
    try {
      const response = await fetch("/api/cart", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          variantSku: variantSku,
          quantity: clamped,
        }),
      });
      if (!response.ok) throw new Error("Unable to update quantity");
      window.dispatchEvent(new Event("cart:changed"));
    } catch {
      setQuantity(previous);
      setNotice("That quantity could not be saved. Try again.");
    } finally {
      setSyncing(false);
    }
  };

  const checkoutHref = `/checkout?buy=1&product=${encodeURIComponent(product.id)}${
    variantSku ? `&variant=${encodeURIComponent(variantSku)}` : ""
  }`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Thanks for buying ${product.name}`}
      className="fixed inset-0 z-[90] flex items-start justify-center overflow-y-auto bg-black/40 p-4 pt-6 backdrop-blur-sm sm:pt-12"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[540px] rounded-full border border-line bg-white p-6 shadow-[0_24px_60px_rgba(16,24,40,0.18)] sm:p-8"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full text-ink transition-colors duration-150 hover:bg-canvas hover:text-brand"
        >
          <CrossGlyph className="h-[18px] w-[18px]" strokeWidth={1.8} />
        </button>

        <div className="pr-11">
          <span className="inline-flex h-8 items-center gap-2 rounded-full bg-success-pale px-3.5 text-[12px]! font-semibold! uppercase tracking-[0.1em]! text-success">
            <FacetMarkGlyph className="h-[15px] w-[15px]" strokeWidth={2} />
            Order started
          </span>
          <h2 className="mt-4 text-[24px]! font-semibold! leading-[1.2]! text-navy sm:text-[27px]!">
            Thanks for buying{" "}
            <span className="text-brand">{product.name}</span>
          </h2>
          <p className="mt-3 text-[15px]! leading-7! text-muted">
            Pick how many you need, then continue to add your delivery address.
          </p>
        </div>

        <div className="mt-6 flex items-center gap-4 rounded-full border border-line bg-tile p-4">
          <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-full border border-line bg-white">
            <Image
              src={image}
              alt={product.name}
              fill
              className="object-contain p-1"
              sizes="96px"
            />
          </div>
          <div className="min-w-0 flex-1 text-left">
            <Link
              href={`/product/${product.slug}`}
              className="block truncate text-[15px]! font-semibold! text-navy hover:text-brand"
            >
              {product.name}
            </Link>
            {colorLabel ? <p className="mt-1.5 text-[14px]! text-muted">Colour: {colorLabel}</p> : null}
            {sizeLabel ? <p className="mt-1.5 text-[14px]! text-muted">Size: {sizeLabel}</p> : null}
            <p className="mt-1.5 text-[14px]! text-muted">
              {product.category?.name ? `${product.category.name} · ` : ""}
              <Price value={unitPrice} /> each
            </p>
          </div>
        </div>

        <div className="mt-6">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[15px]! font-medium! text-ink">Quantity</span>
            <div className="flex items-center overflow-hidden rounded-full border border-line">
              <button
                type="button"
                onClick={() => void applyQuantity(quantity - 1)}
                disabled={minReached || syncing}
                aria-label="Decrease quantity"
                className="flex h-11 w-11 items-center justify-center text-ink transition-colors duration-150 hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-30"
              >
                <SubtractGlyph className="h-[19px] w-[19px]" strokeWidth={1.9} />
              </button>
              <span
                aria-live="polite"
                className="w-12 text-center text-[17px]! font-semibold! text-ink"
              >
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => void applyQuantity(quantity + 1)}
                disabled={maxReached || syncing}
                aria-label="Increase quantity"
                className="flex h-11 w-11 items-center justify-center text-ink transition-colors duration-150 hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-30"
              >
                <AddGlyph className="h-[19px] w-[19px]" strokeWidth={1.9} />
              </button>
            </div>
          </div>
          {maxReached ? (
            <p className="mt-2 text-right text-[13px]! text-muted">
              Only {stock} left in stock.
            </p>
          ) : null}

          <div className="mt-5 flex items-center justify-between border-t border-line pt-5">
            <span className="text-[15px]! font-medium! text-ink">Total</span>
            <span className="text-[24px]! font-semibold! text-navy">
              <Price value={unitPrice * quantity} />
            </span>
          </div>
          {notice ? <p className="mt-2 text-[13px]! text-danger">{notice}</p> : null}
        </div>

        <div className="mt-7 flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full border border-line bg-white text-[15px]! font-semibold! text-ink transition-colors duration-150 hover:border-ink hover:text-brand"
          >
            Keep shopping
          </button>
          <Link
            href={checkoutHref}
            className="btn-press flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-brand px-3 text-[15px]! font-semibold! text-white transition-colors duration-150 hover:bg-brand-deep"
          >
            Continue to address
          </Link>
        </div>
      </div>
    </div>
  );
}
