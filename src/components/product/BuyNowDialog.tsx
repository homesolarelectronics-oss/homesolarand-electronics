"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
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
  /** The Place Order button the dialog should appear next to. */
  anchor?: HTMLElement | null;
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
  anchor,
}: BuyNowDialogProps) {
  const [quantity, setQuantity] = useState(initialQuantity);
  const [syncing, setSyncing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const [position, setPosition] = useState<{
    left: number;
    top: number;
    maxHeight: number;
  } | null>(null);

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
    // Avoid body scroll locking here: it can reset scroll position on mobile,
    // which moves the anchor out from under the dialog.
    return () => {};
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  // Anchor the dialog next to the Place Order button that opened it instead
  // of pinning it to the top-center of the viewport for every product.
  // Positioned in a body portal so ancestor transforms/overflow cannot trap it.
  const place = useCallback(() => {
    if (!open || !anchor || !cardRef.current) {
      setPosition(null);
      return;
    }

    const rect = anchor.getBoundingClientRect();
    const card = cardRef.current;
    const margin = 12;
    const gap = 12;
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const cardWidth = Math.min(540, Math.max(240, viewportWidth - margin * 2));
    const maxHeight = Math.max(160, viewportHeight - margin * 2);
    // scrollHeight keeps the natural content height even when a previous
    // placement capped the card to a shorter viewport space.
    const cardHeight = Math.min(card.scrollHeight + 2, maxHeight);
    const clamp = (value: number, min: number, max: number) =>
      Math.min(Math.max(value, min), Math.max(min, max));

    const centeredLeft = clamp(
      rect.left + rect.width / 2 - cardWidth / 2,
      margin,
      viewportWidth - margin - cardWidth,
    );
    const centeredTop = clamp(
      rect.top + rect.height / 2 - cardHeight / 2,
      margin,
      viewportHeight - margin - cardHeight,
    );

    const fitsInViewport = (left: number, top: number) =>
      left >= margin &&
      top >= margin &&
      left + cardWidth <= viewportWidth - margin &&
      top + cardHeight <= viewportHeight - margin;

    const candidates = [
      { left: centeredLeft, top: rect.bottom + gap },
      { left: centeredLeft, top: rect.top - gap - cardHeight },
      { left: rect.right + gap, top: centeredTop },
      { left: rect.left - gap - cardWidth, top: centeredTop },
    ];
    const fit = candidates.find((candidate) =>
      fitsInViewport(candidate.left, candidate.top),
    );

    const clampToViewport = (left: number, top: number, height: number) => ({
      left: clamp(left, margin, viewportWidth - margin - cardWidth),
      top: clamp(top, margin, viewportHeight - margin - Math.min(height, maxHeight)),
      maxHeight: Math.min(height, maxHeight),
    });

    // If the button is scrolled far off-screen (e.g. body scroll lock shifted
    // layout), keep the dialog fully visible in the viewport.
    const anchorOffscreen =
      rect.bottom < margin ||
      rect.top > viewportHeight - margin ||
      rect.right < margin ||
      rect.left > viewportWidth - margin;

    if (fit && !anchorOffscreen) {
      setPosition(clampToViewport(fit.left, fit.top, cardHeight));
      return;
    }

    // No room on any side at full height: sit on the roomier side of the
    // button and let the card scroll internally instead of overlapping it.
    const spaceAbove = rect.top - gap - margin;
    const spaceBelow = viewportHeight - rect.bottom - gap - margin;
    if (!anchorOffscreen && Math.max(spaceAbove, spaceBelow) >= 120) {
      if (spaceAbove >= spaceBelow) {
        const available = Math.min(maxHeight, spaceAbove);
        setPosition(
          clampToViewport(centeredLeft, rect.top - gap - available, available),
        );
      } else {
        const available = Math.min(maxHeight, spaceBelow);
        setPosition(clampToViewport(centeredLeft, rect.bottom + gap, available));
      }
      return;
    }

    setPosition(clampToViewport(centeredLeft, margin, maxHeight));
  }, [anchor, open]);

  useLayoutEffect(() => {
    if (!open) return;
    place();
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, place]);

  if (!open || !mounted) return null;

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

  return createPortal(
    <div className="fixed inset-0 z-[90]" onClick={onClose}>
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        aria-hidden="true"
      />
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Thanks for buying ${product.name}`}
        onClick={(event) => event.stopPropagation()}
        style={
          anchor
            ? {
                left: position?.left ?? 0,
                top: position?.top ?? 0,
                width: "min(540px, calc(100vw - 24px))",
                maxHeight: position?.maxHeight ?? "calc(100dvh - 24px)",
                visibility: position ? "visible" : "hidden",
              }
            : {
                left: "50%",
                top: 24,
                width: "min(540px, calc(100vw - 24px))",
                maxHeight: "calc(100dvh - 48px)",
                transform: "translateX(-50%)",
              }
        }
        className="fixed overflow-y-auto rounded-[8px] border border-line bg-white p-6 shadow-[0_24px_60px_rgba(16,24,40,0.18)] sm:p-8"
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

        <div className="mt-6 flex items-center gap-4 rounded-[6px] border border-line bg-tile p-4">
          <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-[5px] border border-line bg-white">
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
            <div className="flex items-center overflow-hidden rounded-[6px] border border-line">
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
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-[6px] border border-line bg-white text-[15px]! font-semibold! text-ink transition-colors duration-150 hover:border-ink hover:text-brand"
          >
            Keep shopping
          </button>
          <Link
            href={checkoutHref}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-[6px] bg-[#D97706] px-3 text-[15px]! font-semibold! text-navy transition-colors duration-150 hover:bg-amber-deep"
          >
            Continue to address
          </Link>
        </div>
      </div>
    </div>,
    document.body,
  );
}
