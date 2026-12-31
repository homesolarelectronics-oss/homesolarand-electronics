"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Check, Heart, Loader2, ScanSearch, ShoppingCartPlus } from "lucide-react";
import Link from "next/link";
import { BuyNowDialog } from "@/components/product/BuyNowDialog";
import { PlaceOrderMark } from "@/components/checkout/PlaceOrderMark";
import type { Product } from "@/types";

// Hover is gated to fine pointers: iOS/Android leave :hover stuck after a
// tap, so touch devices rely on the :active states below instead.
const buttonClass =
  "flex h-8 w-8 items-center justify-center rounded-[4px] bg-white text-navy shadow-[0_4px_14px_rgba(11,31,58,0.15)] transition-colors pointer-fine:hover:bg-brand pointer-fine:hover:text-white";

/** Buy-now and quick add-to-cart actions pinned to the bottom of the card. */
export function ProductCardBuyRow({
  product,
  outOfStock,
  compact = false,
}: {
  product: Product;
  outOfStock: boolean;
  /** Shorter row for the compact card used by small-part products. */
  compact?: boolean;
}) {
  const [status, setStatus] = useState<"idle" | "adding" | "added">("idle");
  const [buyDialogOpen, setBuyDialogOpen] = useState(false);
  const [buyAnchor, setBuyAnchor] = useState<HTMLElement | null>(null);
  const resetTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (resetTimer.current) window.clearTimeout(resetTimer.current);
    },
    [],
  );

  const addProductToCart = async () => {
    const response = await fetch("/api/cart", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId: product.id, quantity: 1 }),
    });
    if (!response.ok) throw new Error("Unable to add to cart");
    window.dispatchEvent(new Event("cart:changed"));
  };

  const buyNow = async (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (outOfStock || product.price == null || status === "adding") return;

    setBuyAnchor(event.currentTarget);
    setStatus("adding");
    try {
      await addProductToCart();
      setBuyDialogOpen(true);
    } catch {
      setStatus("idle");
    } finally {
      setStatus("idle");
    }
  };

  const addToCart = async (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (outOfStock || product.price == null || status === "adding") return;

    setStatus("adding");
    try {
      await addProductToCart();
      setStatus("added");
      if (resetTimer.current) window.clearTimeout(resetTimer.current);
      resetTimer.current = window.setTimeout(() => setStatus("idle"), 1000);
    } catch {
      setStatus("idle");
    }
  };

  return (
    <div
      className={`flex flex-col gap-1.5 md:flex-row md:items-stretch md:gap-0 md:rounded-full md:border md:border-navy/10 md:bg-white md:shadow-[0_10px_24px_-16px_rgba(11,31,58,0.45)] md:transition-[border-color,box-shadow] md:duration-200 md:group-hover:border-[#D97706]/40 md:group-hover:shadow-[0_14px_28px_-16px_rgba(217,119,6,0.55)] ${
        compact ? "mt-2 md:mt-2 md:h-9 md:p-0.5" : "mt-3 md:mt-3 md:h-11 md:p-1"
      }`}
    >
      {/* Phones stack the two actions on separate rows; tablet and desktop
          merge them into one order capsule so the primary action leads. */}
      <button
        type="button"
        onClick={buyNow}
        disabled={outOfStock || product.price == null}
        className={`relative flex w-full items-center justify-center gap-1.5 overflow-hidden rounded-[8px] border border-[#F59E0B] bg-[#F59E0B] px-2 text-center font-semibold leading-[1.15] text-[#0B1F3A] opacity-100 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0B1F3A] pointer-fine:hover:border-[#D97706] pointer-fine:hover:bg-[#D97706] active:border-[#B45309] active:bg-[#B45309] active:text-[#0B1F3A] disabled:cursor-not-allowed disabled:opacity-50 md:h-full md:min-w-0 md:flex-1 md:rounded-full md:border-0 md:bg-[linear-gradient(105deg,#F59E0B_0%,#FBBF24_100%)] md:px-4 md:text-[#0B1F3A] md:opacity-100 md:shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_4px_10px_-4px_rgba(217,119,6,0.65)] md:transition-[transform,filter,box-shadow] md:duration-200 md:pointer-fine:hover:-translate-y-px md:pointer-fine:hover:border-0 md:pointer-fine:hover:bg-[linear-gradient(105deg,#F59E0B_0%,#FBBF24_100%)] md:pointer-fine:hover:brightness-[1.03] md:pointer-fine:hover:text-[#0B1F3A] md:pointer-fine:hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_8px_16px_-6px_rgba(217,119,6,0.8)] md:active:translate-y-0 md:active:border-0 md:active:bg-[linear-gradient(105deg,#D97706_0%,#F59E0B_100%)] md:active:text-[#0B1F3A] md:active:brightness-95 ${
          compact ? "h-9 text-[13px] md:px-3 md:text-[12px]" : "h-11 text-[15px] md:text-[13px]"
        }`}
      >
        {!outOfStock && product.price != null ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 -left-1/2 hidden w-1/3 -skew-x-12 bg-white/25 opacity-0 transition-[left,opacity] duration-700 ease-out pointer-fine:group-hover:left-[120%] pointer-fine:group-hover:opacity-100 motion-reduce:hidden md:block"
          />
        ) : null}
        <PlaceOrderMark
          className={compact ? "h-[15px] w-[15px]" : "h-[17px] w-[17px] md:h-[15px] md:w-[15px]"}
        />
        Buy now
      </button>
      <button
        type="button"
        onClick={addToCart}
        disabled={outOfStock || product.price == null}
        aria-label={status === "added" ? "Added to cart" : "Add to cart"}
        title={status === "added" ? "Added to cart" : "Add to cart"}
        className={`flex h-11 w-full items-center justify-center gap-1 rounded-[8px] border-2 border-[#0B1F3A] bg-[#0B1F3A] px-2 text-[12px] font-semibold whitespace-nowrap text-white transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0B1F3A] pointer-fine:hover:bg-[#071527] active:bg-[#071527] disabled:cursor-not-allowed disabled:opacity-50 sm:px-3 sm:text-[13px] md:ml-0.5 md:h-full md:shrink-0 md:rounded-full md:border-0 md:px-0 md:text-[0px] md:transition-colors md:duration-200 ${
          compact ? "md:w-8" : "md:w-9"
        } ${
          status === "added"
            ? "md:bg-success md:text-white md:pointer-fine:hover:bg-success md:active:bg-success"
            : "md:bg-transparent md:text-navy md:pointer-fine:hover:bg-navy md:pointer-fine:hover:text-white md:active:bg-navy-deep md:active:text-white"
        }`}
      >
        {status === "added" ? (
          <>
            <Check className="h-[18px] w-[18px] shrink-0" strokeWidth={2} />
            <span className="md:hidden">Added</span>
          </>
        ) : (
          <>
            <ShoppingCartPlus className="h-[18px] w-[18px] shrink-0" strokeWidth={2.5} />
            <span className="md:hidden">Add to cart</span>
          </>
        )}
      </button>

      <BuyNowDialog
        product={product}
        open={buyDialogOpen}
        onClose={() => setBuyDialogOpen(false)}
        initialQuantity={1}
        anchor={buyAnchor}
      />
    </div>
  );
}

/** Wishlist toggle, revealed with the rest of the card actions on hover. */
export function ProductWishlistButton({
  productId,
  productName,
}: {
  productId: string;
  productName: string;
}) {
  const [status, setStatus] = useState<"idle" | "loading" | "wishlist">("idle");

  const addToWishlist = async (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setStatus("loading");

    try {
      const response = await fetch("/api/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      });
      if (!response.ok) throw new Error("Unable to add to wishlist");
      window.dispatchEvent(new Event("wishlist:changed"));
      setStatus("wishlist");
      window.setTimeout(() => setStatus("idle"), 1600);
    } catch {
      setStatus("idle");
    }
  };

  return (
    <button
      type="button"
      onClick={addToWishlist}
      aria-label={`Add ${productName} to wishlist`}
      className={`${buttonClass} translate-x-1 opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100 group-focus-within:translate-x-0 group-focus-within:opacity-100`}
    >
      {status === "loading" ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : status === "wishlist" ? (
        <Check className="h-3.5 w-3.5" />
      ) : (
        <Heart className="h-3.5 w-3.5" />
      )}
    </button>
  );
}

/** Straight to the product page, with a hover hint inviting the click. */
export function ProductViewDetailsLink({
  slug,
  productName,
}: {
  slug: string;
  productName: string;
}) {
  return (
    <div className="group/view relative opacity-50 transition-opacity duration-200 pointer-fine:hover:opacity-100 pointer-fine:group-hover:opacity-100 group-focus-within:opacity-100">
      <Link
        href={`/product/${slug}`}
        onClick={(event) => event.stopPropagation()}
        aria-label={`View ${productName} details`}
        className="flex h-8 w-8 items-center justify-center rounded-none border-2 border-dashed border-navy/40 bg-white text-navy/70 transition-all duration-200 pointer-fine:hover:border-brand pointer-fine:hover:text-brand pointer-fine:hover:shadow-[0_10px_24px_rgba(29,78,216,0.20)] sm:h-11 sm:w-11"
      >
        <ScanSearch className="h-4 w-4 sm:h-5 sm:w-5" />
      </Link>
      <span className="pointer-events-none absolute bottom-[calc(100%+10px)] right-0 whitespace-nowrap rounded-[4px] bg-navy px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-white opacity-0 shadow-[0_6px_20px_rgba(11,31,58,0.25)] transition-opacity duration-150 pointer-fine:group-hover/view:opacity-100">
        Click to view product details
      </span>
    </div>
  );
}