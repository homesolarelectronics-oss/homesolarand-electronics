"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import {
  Heart,
  Loader2,
  Minus,
  Plus,
  ShoppingCart,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { Price } from "@/components/currency/Price";
import { PlaceOrderMark } from "@/components/checkout/PlaceOrderMark";
import {
  DocumentHeader,
  type DocumentSeller,
} from "@/components/document/DocumentHeader";
import type { CartLine, CartResponse } from "@/types";

type CartViewProps = {
  initialCart: CartResponse;
  orderingAvailable: boolean;
  helperText: string;
  supportEmail: string;
  supportPhone: string;
  seller: DocumentSeller;
};

type CouponState = { status: "idle" | "loading"; message: string | null };

function variantLabel(line: CartLine) {
  const color =
    line.product.options.colors.find((option) => option.value === line.variant?.color)?.label ??
    line.variant?.color ??
    "";
  const size =
    line.product.options.sizes.find((option) => option.value === line.variant?.size)?.label ??
    line.variant?.size ??
    "";
  return [color, size].filter(Boolean).join(" · ");
}

function hasBlockingNotice(cart: CartResponse) {
  return cart.items.some((item) => item.notice === "unavailable" || item.notice === "stock");
}

export function CartView({
  initialCart,
  orderingAvailable,
  helperText,
  supportEmail,
  supportPhone,
  seller,
}: CartViewProps) {
  const [cart, setCart] = useState<CartResponse>(initialCart);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [couponCode, setCouponCode] = useState("");
  const [coupon, setCoupon] = useState<CouponState>({ status: "idle", message: null });
  const snapshot = useRef<CartResponse>(initialCart);

  const commit = (next: CartResponse) => {
    snapshot.current = next;
    setCart(next);
    window.dispatchEvent(new Event("cart:changed"));
  };

  const syncCart = async () => {
    const response = await fetch("/api/cart", { cache: "no-store" });
    if (!response.ok) return;
    const next = (await response.json()) as CartResponse;
    commit(next);
  };

  const changeQuantity = async (line: CartLine, quantity: number) => {
    if (quantity < 0 || quantity > 99) return;
    const previous = cart;
    const nextItems = quantity === 0
      ? cart.items.filter((item) => item.key !== line.key)
      : cart.items.map((item) =>
          item.key === line.key
            ? { ...item, quantity, lineTotal: Math.round(item.unitPrice * quantity * 100) / 100 }
            : item,
        );
    const unit = line.product.pricing?.originalPrice ?? line.unitPrice;
    const delta = Math.round((quantity - line.quantity) * unit * 100) / 100;
    setCart({
      ...cart,
      items: nextItems,
      count: nextItems.reduce((sum, item) => sum + item.quantity, 0),
      subtotal: Math.round((cart.subtotal + delta) * 100) / 100,
      total: Math.max(0, Math.round((cart.total + delta) * 100) / 100),
    });
    setBusyKey(line.key);
    setNotice(null);

    try {
      const response = await fetch("/api/cart", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: line.product.id,
          variantSku: line.variant?.sku ?? undefined,
          quantity,
        }),
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        setCart(previous);
        setNotice(data?.error ?? "The quantity could not be updated.");
        await syncCart();
        return;
      }

      commit((await response.json()) as CartResponse);
    } catch {
      setCart(previous);
      setNotice("The cart could not be updated. Check your connection and try again.");
    } finally {
      setBusyKey(null);
    }
  };

  const removeLine = async (line: CartLine) => {
    const previous = cart;
    const nextItems = cart.items.filter((item) => item.key !== line.key);
    setCart({
      ...cart,
      items: nextItems,
      count: nextItems.reduce((sum, item) => sum + item.quantity, 0),
    });
    setBusyKey(line.key);
    setNotice(null);

    try {
      const response = await fetch(
        `/api/cart?productId=${encodeURIComponent(line.product.id)}${
          line.variant?.sku ? `&variantSku=${encodeURIComponent(line.variant.sku)}` : ""
        }`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        setCart(previous);
        setNotice("The item could not be removed. Try again.");
        return;
      }
      commit((await response.json()) as CartResponse);
    } catch {
      setCart(previous);
      setNotice("The item could not be removed. Check your connection and try again.");
    } finally {
      setBusyKey(null);
    }
  };

  const moveToWishlist = async (line: CartLine) => {
    setBusyKey(line.key);
    setNotice(null);
    try {
      const wishlistResponse = await fetch("/api/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: line.product.id }),
      });
      if (!wishlistResponse.ok) {
        setNotice("The item could not be saved to your wishlist.");
        return;
      }
      window.dispatchEvent(new Event("wishlist:changed"));
      await removeLine(line);
    } finally {
      setBusyKey(null);
    }
  };

  const applyCoupon = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCoupon({ status: "loading", message: null });
    try {
      const response = await fetch("/api/cart/coupon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: couponCode }),
      });
      const data = (await response.json().catch(() => null)) as
        | (CartResponse & { error?: string })
        | null;
      if (!response.ok || !data) {
        setCoupon({ status: "idle", message: data?.error ?? "The coupon could not be applied." });
        return;
      }
      commit(data);
      setCouponCode("");
      setCoupon({ status: "idle", message: null });
    } catch {
      setCoupon({ status: "idle", message: "The coupon could not be applied. Try again." });
    }
  };

  const removeCoupon = async () => {
    setCoupon({ status: "loading", message: null });
    try {
      const response = await fetch("/api/cart/coupon", { method: "DELETE" });
      if (!response.ok) {
        setCoupon({ status: "idle", message: "The coupon could not be removed." });
        return;
      }
      commit((await response.json()) as CartResponse);
      setCoupon({ status: "idle", message: null });
    } catch {
      setCoupon({ status: "idle", message: "The coupon could not be removed. Try again." });
    }
  };

  if (!cart.items.length) {
    return (
      <section className="border border-line bg-white p-6 shadow-[0_18px_50px_-32px_rgba(11,31,58,0.35)] sm:p-10 print:border-0 print:p-0 print:shadow-none">
        <DocumentHeader
          seller={seller}
          title="Cart"
          subtitle="Order review"
          note="Review your items and continue to checkout to generate your invoice."
        />
        <div className="mt-10 border-y border-line py-14 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-tile text-navy">
            <ShoppingCart className="h-5 w-5" strokeWidth={1.8} />
          </span>
          <h2 className="mt-4 text-[20px] font-semibold text-ink">Your cart is empty</h2>
          <p className="mx-auto mt-2 max-w-md text-[13px] leading-6 text-muted">
            Explore solar panels, inverters, batteries, and more.
          </p>
          <Link
            href="/search"
            className="mx-auto mt-6 inline-flex h-12 items-center justify-center rounded-[6px] border border-[#D97706] bg-[#F59E0B] px-8 text-[13px] font-bold tracking-[0.04em] text-[#0B1F3A] shadow-[0_10px_28px_rgba(245,158,11,0.35)] transition-[transform,box-shadow,background-color] hover:-translate-y-px hover:bg-[#D97706] hover:shadow-[0_14px_32px_rgba(217,119,6,0.4)]"
          >
            Shop products
          </Link>
        </div>
      </section>
    );
  }

  const blocking = hasBlockingNotice(cart);

  return (
    <section className="border border-line bg-white p-6 shadow-[0_18px_50px_-32px_rgba(11,31,58,0.35)] sm:p-10 print:border-0 print:p-0 print:shadow-none">
      <DocumentHeader
        seller={seller}
        title="Cart"
        subtitle="Order review"
        note="Review your items, then continue to checkout to confirm your order."
      />

      {notice ? (
        <div
          role="alert"
          className="mt-6 flex items-start justify-between gap-3 border border-danger/30 bg-danger-pale px-4 py-3 text-[12px] text-danger"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss message"
            className="text-danger/70 transition-colors hover:text-danger"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      <section className="mt-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-navy">
              Items in your cart
            </h2>
            <p className="mt-1 text-[11px] text-muted">
              {cart.items.length} {cart.items.length === 1 ? "line" : "lines"} · {cart.count}{" "}
              {cart.count === 1 ? "unit" : "units"}
            </p>
          </div>
          <Link
            href="/"
            className="text-[11px] text-muted underline underline-offset-2 hover:text-ink print:hidden"
          >
            Continue shopping
          </Link>
        </div>

        <div className="mt-3 overflow-x-auto border border-line">
          <table className="w-full min-w-[700px] text-left text-[12px]">
            <thead className="bg-tile text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Item
                </th>
                <th scope="col" className="px-3 py-3 text-center">
                  Qty
                </th>
                <th scope="col" className="px-3 py-3 text-right">
                  Unit price
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Line total
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {cart.items.map((line) => {
                const options = variantLabel(line);
                const busy = busyKey === line.key;
                const originalPrice = line.product.pricing?.originalPrice ?? null;

                return (
                  <tr key={line.key} className="align-top">
                    <td className="px-4 py-4">
                      <div className="flex items-start gap-3">
                        <Link
                          href={`/product/${line.product.slug}`}
                          className="relative h-16 w-16 shrink-0 overflow-hidden rounded-[4px] bg-tile"
                        >
                          <Image
                            src={line.product.image}
                            alt={line.product.name}
                            fill
                            sizes="64px"
                            className="object-cover"
                          />
                        </Link>
                        <div className="min-w-0">
                          <Link
                            href={`/product/${line.product.slug}`}
                            className="font-medium text-navy transition-colors hover:text-brand"
                          >
                            {line.product.name}
                          </Link>
                          <p className="mt-0.5 text-[11px] text-muted">
                            {line.product.category.name}
                            {options ? ` · ${options}` : ""}
                          </p>
                          <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px]">
                            <button
                              type="button"
                              onClick={() => void moveToWishlist(line)}
                              disabled={busy}
                              className="flex items-center gap-1.5 text-muted transition-colors hover:text-brand disabled:opacity-40"
                            >
                              <Heart className="h-3.5 w-3.5" /> Move to wishlist
                            </button>
                            <button
                              type="button"
                              onClick={() => void removeLine(line)}
                              disabled={busy}
                              className="flex items-center gap-1.5 text-muted transition-colors hover:text-danger disabled:opacity-40"
                            >
                              {busy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5" />
                              )}
                              Remove
                            </button>
                          </div>
                          {line.notice === "unavailable" ? (
                            <p className="mt-2 max-w-[340px] text-[11px] leading-5 text-danger">
                              This item is no longer available. Remove it to continue to checkout.
                            </p>
                          ) : null}
                          {line.notice === "stock" ? (
                            <p className="mt-2 max-w-[340px] text-[11px] leading-5 text-warning">
                              Only {line.stock} left in stock. Reduce the quantity to continue to
                              checkout.
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-4">
                      <div
                        role="group"
                        aria-label={`Quantity for ${line.product.name}`}
                        className="mx-auto flex h-9 w-fit items-center rounded-[4px] border border-line"
                      >
                        <button
                          type="button"
                          aria-label={`Decrease quantity of ${line.product.name}`}
                          onClick={() => void changeQuantity(line, line.quantity - 1)}
                          disabled={busy}
                          className="flex h-9 w-9 items-center justify-center text-navy transition-colors hover:bg-tile disabled:opacity-40"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span
                          className="w-8 text-center text-[13px] font-medium"
                          aria-live="polite"
                        >
                          {line.quantity}
                        </span>
                        <button
                          type="button"
                          aria-label={`Increase quantity of ${line.product.name}`}
                          onClick={() => void changeQuantity(line, line.quantity + 1)}
                          disabled={busy || line.quantity >= Math.min(99, line.stock)}
                          className="flex h-9 w-9 items-center justify-center text-navy transition-colors hover:bg-tile disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="px-3 py-4 text-right">
                      <span className="font-medium text-ink">
                        <Price value={line.unitPrice} />
                      </span>
                      {originalPrice && originalPrice > line.unitPrice ? (
                        <span className="mt-0.5 block text-[11px] text-muted line-through">
                          <Price value={originalPrice} />
                        </span>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-right font-semibold text-ink">
                      <Price value={line.lineTotal} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="space-y-5">
          <section>
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-navy">
              Coupon code
            </h2>
            <p className="mt-1 text-[11px] leading-5 text-muted">
              Have a discount code? Apply it and the totals update instantly.
            </p>
            <form onSubmit={applyCoupon} className="mt-3 max-w-md">
              <label htmlFor="coupon-code" className="sr-only">
                Coupon code
              </label>
              <div className="flex gap-2">
                <input
                  id="coupon-code"
                  value={couponCode}
                  onChange={(event) => setCouponCode(event.target.value)}
                  autoComplete="off"
                  className="h-11 min-w-0 flex-1 rounded-[4px] border border-line bg-white px-3 text-[12px] text-ink outline-none transition-colors placeholder:text-muted focus:border-brand"
                  placeholder="Enter code"
                />
                <button
                  type="submit"
                  disabled={coupon.status === "loading" || couponCode.trim().length < 2}
                  className="h-11 rounded-[4px] border border-navy px-5 text-[11px] font-semibold uppercase tracking-[0.08em] text-navy transition-colors hover:bg-navy hover:text-white disabled:opacity-40"
                >
                  {coupon.status === "loading" ? "Applying" : "Apply"}
                </button>
              </div>
              {coupon.message || cart.couponError ? (
                <p className="mt-2 text-[11px] text-danger">
                  {coupon.message ?? cart.couponError}
                </p>
              ) : null}
            </form>
          </section>

          <div className="border border-line bg-tile/40 p-4 text-[11px] leading-5 text-muted">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-navy">
              Delivery
            </p>
            <p className="mt-1">
              Shipping is calculated at checkout after you choose a province and district. Your
              final invoice is generated when you place the order.
            </p>
          </div>
        </div>

        <aside className="h-fit border border-line bg-tile/60 p-5">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-navy">
            Order summary
          </h2>
          <dl className="mt-4 space-y-3 text-[12px]">
            <div className="flex justify-between gap-4 text-muted">
              <dt>Items</dt>
              <dd className="text-ink">{cart.count}</dd>
            </div>
            <div className="flex justify-between gap-4 text-muted">
              <dt>Subtotal</dt>
              <dd className="text-ink">
                <Price value={cart.subtotal} />
              </dd>
            </div>
            {cart.campaignDiscount > 0 ? (
              <div className="flex justify-between gap-4 text-muted">
                <dt>Campaign discount</dt>
                <dd className="text-success">
                  −<Price value={cart.campaignDiscount} />
                </dd>
              </div>
            ) : null}
            {cart.coupon ? (
              <div className="flex items-start justify-between gap-4 text-muted">
                <dt className="flex items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5" />
                  {cart.coupon.code}
                </dt>
                <dd className="flex items-center gap-2 text-success">
                  −<Price value={cart.coupon.discount} />
                  <button
                    type="button"
                    onClick={() => void removeCoupon()}
                    aria-label={`Remove coupon ${cart.coupon.code}`}
                    className="text-muted transition-colors hover:text-danger"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </dd>
              </div>
            ) : null}
            <div className="flex justify-between gap-4 text-muted">
              <dt>Shipping</dt>
              <dd className="text-ink">
                {cart.shippingPending ? (
                  "Calculated at checkout"
                ) : cart.freeShipping || cart.shipping === 0 ? (
                  "Free"
                ) : (
                  <Price value={cart.shipping} />
                )}
              </dd>
            </div>
            {cart.taxAdded && cart.tax > 0 ? (
              <div className="flex justify-between gap-4 text-muted">
                <dt>VAT added ({cart.taxRate || 18}%)</dt>
                <dd className="text-ink">
                  <Price value={cart.tax} />
                </dd>
              </div>
            ) : null}
            <div className="flex justify-between gap-4 border-t border-line pt-3 text-[15px] font-semibold text-ink">
              <dt>Total</dt>
              <dd>
                <Price value={cart.total} />
              </dd>
            </div>
          </dl>
          <p className="mt-3 text-[11px] leading-5 text-muted">
            VAT is added at checkout only if you request an EBM receipt.
          </p>
        </aside>
      </div>

      <div className="mt-10 border-t border-line pt-7 text-center print:hidden">
        {!orderingAvailable ? (
          <div className="mx-auto max-w-[460px] border border-warning/30 bg-warning-pale px-4 py-3 text-left text-[12px] leading-5 text-warning">
            <p>Ordering is temporarily unavailable. Please contact us.</p>
            <p className="mt-1">
              <a href={`tel:${supportPhone}`} className="underline underline-offset-2">
                {supportPhone}
              </a>
              {" · "}
              <a href={`mailto:${supportEmail}`} className="underline underline-offset-2">
                {supportEmail}
              </a>
            </p>
          </div>
        ) : blocking ? (
          <p className="mx-auto max-w-[460px] text-[12px] leading-5 text-danger">
            Resolve the item notices above before checking out.
          </p>
        ) : (
          <p className="mx-auto max-w-[460px] text-[12px] leading-5 text-muted">{helperText}</p>
        )}

        {orderingAvailable && !blocking ? (
          <Link
            href="/checkout"
            className="mx-auto mt-4 flex h-14 w-full max-w-[420px] items-center justify-center gap-2.5 rounded-[6px] border border-[#D97706] bg-[#F59E0B] px-8 text-[14px] font-bold tracking-[0.04em] text-[#0B1F3A] shadow-[0_10px_28px_rgba(245,158,11,0.35)] transition-[transform,box-shadow,background-color] hover:-translate-y-px hover:bg-[#D97706] hover:shadow-[0_14px_32px_rgba(217,119,6,0.4)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B] active:translate-y-0"
          >
            <PlaceOrderMark className="h-5 w-5" />
            Proceed to checkout
          </Link>
        ) : (
          <button
            type="button"
            disabled
            className="mx-auto mt-4 flex h-14 w-full max-w-[420px] cursor-not-allowed items-center justify-center rounded-[6px] bg-navy/40 px-8 text-[14px] font-bold tracking-[0.04em] text-white"
          >
            {orderingAvailable ? "Resolve item notices to continue" : "Checkout unavailable"}
          </button>
        )}
      </div>
    </section>
  );
}
