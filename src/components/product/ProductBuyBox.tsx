"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Price } from "@/components/currency/Price";
import { BuyNowDialog } from "@/components/product/BuyNowDialog";
import { ArrowRight } from "lucide-react";
import {
  CrossGlyph,
  FacetMarkGlyph,
  ManifestGlyph,
  RadianceGlyph,
  SignalGlyph,
  SpanGlyph,
} from "@/components/product/ProductGlyphs";
import { WishlistButton } from "@/components/product/WishlistButton";
import type { Product, ProductVariant } from "@/types";

type CartState = "idle" | "loading" | "added" | "error";

type ProductBuyBoxProps = {
  product: Product;
  /** WhatsApp quote link (or the contact page) for price-on-request / restock enquiries. */
  quoteHref: string;
  contactPhone?: string;
  contactEmail?: string;
  deliveryNote?: string;
  paymentLabels?: string[];
};

export function ProductBuyBox({
  product,
  quoteHref,
  contactPhone,
  contactEmail,
  deliveryNote,
  paymentLabels,
}: ProductBuyBoxProps) {
  const colors = product.options.colors;
  const sizes = product.options.sizes;
  const hasColors = colors.length > 0;
  const hasSizes = sizes.length > 0;
  const variants = product.variants;

  const initialVariant = useMemo(
    () =>
      variants.find((variant) => variant.isDefault) ??
      variants.find((variant) => variant.stock > 0) ??
      variants[0] ??
      null,
    [variants],
  );

  const [selectedColor, setSelectedColor] = useState<string | null>(
    hasColors ? initialVariant?.color ?? colors[0]?.value ?? null : null,
  );
  const [selectedSize, setSelectedSize] = useState<string | null>(
    hasSizes ? initialVariant?.size ?? sizes[0]?.value ?? null : null,
  );
  const [cartState, setCartState] = useState<CartState>("idle");
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [buyDialogOpen, setBuyDialogOpen] = useState(false);
  const [buyAnchor, setBuyAnchor] = useState<HTMLElement | null>(null);
  // Quantity is chosen inside the Buy Now dialog, which patches the cart line
  // directly, so the page-level action always starts from a single unit.
  const cartQuantity = 1;
  const cartTimer = useRef<number | null>(null);

  const selectedVariant = resolveVariant(variants, hasColors, hasSizes, selectedColor, selectedSize);
  const quote = selectedVariant
    ? product.variantPricing?.[selectedVariant.sku]
    : product.pricing;
  const listPrice = selectedVariant?.price ?? product.price;
  const price = quote?.effectivePrice ?? listPrice;
  const compareAtPrice =
    quote && quote.discountPercent > 0
      ? quote.originalPrice
      : selectedVariant
        ? selectedVariant.compareAtPrice ?? null
        : product.compareAtPrice ?? null;
  const discount =
    quote && quote.discountPercent > 0
      ? quote.discountPercent
      : price != null && compareAtPrice && compareAtPrice > price
        ? Math.round(((compareAtPrice - price) / compareAtPrice) * 100)
        : null;
  const priceUnavailable = price == null;
  const stock = selectedVariant ? selectedVariant.stock : product.stock;
  const status = stock <= 0 ? "Out of Stock" : stock <= 5 ? "Low Stock" : "In Stock";
  const outOfStock = stock <= 0;
  const quoteRequired = priceUnavailable || outOfStock;
  const statusTone = outOfStock
    ? "border-danger/25 bg-danger-pale text-danger"
    : stock <= 5
      ? "border-warning/25 bg-warning-pale text-warning"
      : "border-success/25 bg-success-pale text-success";

  const selectedColorLabel = colors.find((color) => color.value === selectedColor)?.label ?? "";
  const selectedSizeLabel = sizes.find((size) => size.value === selectedSize)?.label ?? "";

  const variantAvailable = (color: string | null, size: string | null) =>
    variants.some((variant) => {
      if (hasColors && variant.color !== null && variant.color !== color) return false;
      if (hasSizes && variant.size !== null && variant.size !== size) return false;
      return variant.stock > 0;
    });

  const colorEnabled = (value: string) => !variants.length || variantAvailable(value, selectedSize);
  const sizeEnabled = (value: string) => !variants.length || variantAvailable(selectedColor, value);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const queryColor = params.get("color");
    const querySize = params.get("size");

    if (hasColors && queryColor && colors.some((color) => color.value === queryColor)) {
      queueMicrotask(() => setSelectedColor(queryColor));
    }
    if (hasSizes && querySize && sizes.some((size) => size.value === querySize)) {
      queueMicrotask(() => setSelectedSize(querySize));
    }
  }, [colors, hasColors, hasSizes, sizes]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (hasColors && selectedColor) params.set("color", selectedColor);
    else params.delete("color");
    if (hasSizes && selectedSize) params.set("size", selectedSize);
    else params.delete("size");

    const query = params.toString();
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`,
    );
  }, [hasColors, hasSizes, selectedColor, selectedSize]);

  useEffect(() => {
    if (!sizeGuideOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSizeGuideOpen(false);
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [sizeGuideOpen]);

  useEffect(
    () => () => {
      if (cartTimer.current) window.clearTimeout(cartTimer.current);
    },
    [],
  );

  const selectColor = (value: string) => {
    if (!colorEnabled(value)) return;
    setSelectedColor(value);

    if (hasSizes && !variantAvailable(value, selectedSize)) {
      const nextSize = sizes.find((size) => variantAvailable(value, size.value));
      setSelectedSize(nextSize?.value ?? null);
    }
  };

  const selectSize = (value: string) => {
    if (!sizeEnabled(value)) return;
    setSelectedSize(value);
  };

  const buyNow = async (anchor?: HTMLElement | null) => {
    if (quoteRequired || cartState === "loading") return;

    setBuyAnchor(anchor ?? null);
    setCartState("loading");
    try {
      const response = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          variantSku: selectedVariant?.sku,
          quantity: cartQuantity,
        }),
      });
      if (!response.ok) throw new Error("Unable to add to cart");

      window.dispatchEvent(new Event("cart:changed"));
      setCartState("added");
      setBuyDialogOpen(true);
      if (cartTimer.current) window.clearTimeout(cartTimer.current);
      cartTimer.current = window.setTimeout(() => setCartState("idle"), 1500);
    } catch {
      setCartState("error");
      if (cartTimer.current) window.clearTimeout(cartTimer.current);
      cartTimer.current = window.setTimeout(() => setCartState("idle"), 1500);
    }
  };

  const addToCart = async () => {
    if (quoteRequired || cartState === "loading") return;

    setCartState("loading");
    try {
      const response = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          variantSku: selectedVariant?.sku,
          quantity: cartQuantity,
        }),
      });
      if (!response.ok) throw new Error("Unable to add to cart");

      window.dispatchEvent(new Event("cart:changed"));
      setCartState("added");
      if (cartTimer.current) window.clearTimeout(cartTimer.current);
      cartTimer.current = window.setTimeout(() => setCartState("idle"), 1500);
    } catch {
      setCartState("error");
      if (cartTimer.current) window.clearTimeout(cartTimer.current);
      cartTimer.current = window.setTimeout(() => setCartState("idle"), 1500);
    }
  };

  const quoteIsExternal = quoteHref.startsWith("http");
  const phoneHref = contactPhone ? `tel:${contactPhone.replace(/[^\d+]/g, "")}` : null;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span
          className={`inline-flex h-8 items-center gap-2 rounded-[4px] border px-3 text-[12px]! font-semibold! uppercase tracking-[0.1em]! ${statusTone}`}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
          {status}
        </span>
        {product.brand ? (
          <span className="text-[13px]! font-medium! uppercase tracking-[0.08em]! text-muted">
            {product.brand}
          </span>
        ) : null}
      </div>

      <h1 className="mt-4 text-[30px]! font-semibold! leading-[1.15]! tracking-[-0.02em]! text-navy sm:text-[35px]! lg:text-[38px]!">
        {product.name}
      </h1>

      <div className="mt-4 min-h-[24px]">
        {product.ratingCount > 0 && product.ratingAverage > 0 ? (
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[14px]">
            <span
              role="img"
              className="flex items-center gap-[2px] text-amber-ink"
              aria-label={`Rated ${product.ratingAverage.toFixed(1)} out of 5`}
            >
              {Array.from({ length: 5 }).map((_, index) => (
                <RadianceGlyph
                  key={index}
                  className="h-[17px] w-[17px]"
                  filled={index < Math.round(product.ratingAverage)}
                  strokeWidth={1.5}
                />
              ))}
            </span>
            <span className="font-semibold text-ink">{product.ratingAverage.toFixed(1)}</span>
            <a
              href="#reviews"
              className="text-muted underline decoration-line underline-offset-4 transition-colors hover:text-ink"
            >
              ({product.ratingCount} {product.ratingCount === 1 ? "review" : "reviews"})
            </a>
          </div>
        ) : (
          <a
            href="#reviews"
            className="inline-flex items-center gap-2 text-[14px] text-muted underline decoration-line underline-offset-4 transition-colors hover:text-ink"
          >
            <RadianceGlyph className="h-[17px] w-[17px] text-amber-ink" strokeWidth={1.6} />
            No reviews yet — be the first to review
          </a>
        )}
      </div>

      <div className="mt-6 border-y border-line py-5">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
          <div className="min-w-0">
            <p className="text-[12px]! font-semibold! uppercase tracking-[0.12em]! text-muted">
              Price
            </p>
            <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span
                className={`${
                  priceUnavailable
                    ? "text-[28px]! sm:text-[32px]!"
                    : "text-[34px]! sm:text-[38px]!"
                } font-bold! leading-none! tracking-[-0.02em]! text-navy`}
              >
                <Price value={price} testId="product-price" />
              </span>
              {compareAtPrice && discount ? (
                <span className="text-[15px]! text-muted line-through">
                  <Price value={compareAtPrice} />
                </span>
              ) : null}
            </div>
          </div>
          {compareAtPrice && discount && !priceUnavailable ? (
            <span className="inline-flex h-7 shrink-0 items-center rounded-[4px] bg-danger-pale px-2.5 text-[12px]! font-semibold! uppercase tracking-[0.08em]! text-danger">
              {discount}% off
            </span>
          ) : null}
        </div>

        {priceUnavailable ? (
          <p className="mt-3 text-[15px]! leading-7! text-muted">
            Priced per order. Send us a message and we&apos;ll confirm the current price, stock and
            delivery options.
          </p>
        ) : outOfStock ? (
          <p className="mt-3 text-[15px]! leading-7! text-muted">
            Currently out of stock. Message us to confirm the next restock date or ask about a
            similar alternative.
          </p>
        ) : null}
      </div>

      {product.shortDescription ? (
        <p className="mt-5 max-w-[56ch] text-[15px]! leading-[1.75]! text-muted">
          {product.shortDescription}
        </p>
      ) : null}

      {(deliveryNote || (paymentLabels && paymentLabels.length > 0)) ? (
        <div className="mt-5 grid gap-3 rounded-[5px] bg-[#FAF8F4] p-4 text-[13px] leading-6 text-muted">
          <div className="flex items-start justify-between gap-3">
            <span className="font-semibold text-ink">Stock</span>
            <span>{outOfStock ? "Out of stock" : stock <= 5 ? `Low stock (${stock} left)` : "In stock"}</span>
          </div>
          {deliveryNote ? (
            <div className="flex items-start justify-between gap-3">
              <span className="font-semibold text-ink">Delivery</span>
              <span className="text-right">{deliveryNote}</span>
            </div>
          ) : null}
          {paymentLabels && paymentLabels.length > 0 ? (
            <div className="flex items-start justify-between gap-3">
              <span className="font-semibold text-ink">Payments</span>
              <span className="text-right">{paymentLabels.join(", ")}</span>
            </div>
          ) : null}
        </div>
      ) : null}

      {hasColors || hasSizes ? (
        <div className="mt-6 space-y-5 border-b border-line pb-6">
          {hasColors ? (
            <div>
              <div className="flex items-center gap-2 text-[14px]">
                <span className="font-semibold uppercase tracking-[0.08em] text-muted">Colour:</span>
                <span className="font-medium text-ink">{selectedColorLabel}</span>
              </div>
              <div className="mt-3 flex items-center gap-3">
                {colors.map((color) => {
                  const selected = color.value === selectedColor;
                  const enabled = colorEnabled(color.value);
                  return (
                    <button
                      key={color.value}
                      type="button"
                      onClick={() => selectColor(color.value)}
                      disabled={!enabled}
                      aria-label={`Color ${color.label}`}
                      aria-pressed={selected}
                      className={`flex h-[38px] w-[38px] items-center justify-center rounded-full border transition-opacity duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                        selected ? "border-ink" : "border-transparent"
                      } ${enabled ? "" : "cursor-not-allowed opacity-30"}`}
                    >
                      <span
                        className="block h-[29px] w-[29px] rounded-full border border-line"
                        style={{ backgroundColor: color.hex }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {hasSizes ? (
            <div>
              <div className="flex items-center justify-between gap-3 text-[14px]">
                <span className="flex items-center gap-2">
                  <span className="font-semibold uppercase tracking-[0.08em] text-muted">Size:</span>
                  <span className="font-medium text-ink">{selectedSizeLabel}</span>
                </span>
                {product.sizeGuide ? (
                  <button
                    type="button"
                    onClick={() => setSizeGuideOpen(true)}
                    className="flex items-center gap-2 text-muted underline underline-offset-4 transition-colors duration-150 hover:text-ink"
                  >
                    <SpanGlyph className="h-[18px] w-[18px]" strokeWidth={1.7} />
                    Size Guide
                  </button>
                ) : null}
              </div>

              <div className="mt-3 flex flex-wrap gap-2.5">
                {sizes.map((size) => {
                  const selected = size.value === selectedSize;
                  const enabled = sizeEnabled(size.value);
                  return (
                    <button
                      key={size.value}
                      type="button"
                      onClick={() => selectSize(size.value)}
                      disabled={!enabled}
                      aria-pressed={selected}
                      className={`flex h-11 min-w-[64px] items-center justify-center rounded-[5px] border px-4 text-[14px] font-medium transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                        selected
                          ? "border-ink bg-ink text-white"
                          : enabled
                            ? "border-line bg-white text-ink hover:border-ink"
                            : "cursor-not-allowed border-line/60 text-muted/50"
                      }`}
                    >
                      {size.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {quoteRequired ? (
        <div className="mt-7">
          <div className="flex items-stretch gap-3">
            <a
              href={quoteHref}
              {...(quoteIsExternal ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className="flex h-14 flex-1 items-center justify-center gap-2.5 rounded-[8px] border border-[#D97706] bg-[#F59E0B] px-4 text-[15px]! font-bold! tracking-[0.01em]! text-[#0B1F3A] shadow-[0_10px_28px_rgba(245,158,11,0.35)] transition-[transform,box-shadow,background-color] hover:-translate-y-px hover:bg-[#D97706] hover:shadow-[0_14px_32px_rgba(217,119,6,0.4)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B] active:translate-y-0"
            >
              <SignalGlyph className="h-[20px] w-[20px] shrink-0" strokeWidth={1.8} />
              {priceUnavailable ? "Request price & availability" : "Ask about restock"}
            </a>
            <WishlistButton
              productId={product.id}
              productName={product.name}
              glyph="orbit"
              className="flex h-14 shrink-0 items-center justify-center gap-2 rounded-[8px] border border-line bg-white px-4 text-[14px]! font-semibold! text-ink transition-colors duration-150 hover:border-ink hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              iconClassName="h-[21px] w-[21px]"
              labelClassName="hidden sm:inline"
            />
          </div>

          {contactPhone || contactEmail ? (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1.5 text-[14px] text-muted">
              {contactPhone && phoneHref ? (
                <span>
                  Call{" "}
                  <a
                    href={phoneHref}
                    className="font-medium text-ink underline decoration-line underline-offset-4 transition-colors hover:text-brand"
                  >
                    {contactPhone}
                  </a>
                </span>
              ) : null}
              {contactPhone && contactEmail ? (
                <span className="text-line" aria-hidden="true">
                  ·
                </span>
              ) : null}
              {contactEmail ? (
                <span>
                  Email{" "}
                  <a
                    href={`mailto:${contactEmail}`}
                    className="font-medium text-ink underline decoration-line underline-offset-4 transition-colors hover:text-brand"
                  >
                    {contactEmail}
                  </a>
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : (
        <div className="mt-7">
          <div className="grid grid-cols-[minmax(0,1fr)_56px] gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_56px]">
            <button
              type="button"
              onClick={() => void addToCart()}
              disabled={cartState === "loading"}
              className="flex h-14 items-center justify-center gap-2.5 rounded-[8px] bg-navy px-4 text-[15px]! font-semibold! text-white transition-colors duration-150 hover:bg-navy-deep focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:cursor-wait disabled:opacity-70"
            >
              {cartState === "added" ? (
                <FacetMarkGlyph className="h-[20px] w-[20px]" strokeWidth={1.9} />
              ) : (
                <ManifestGlyph className="h-[20px] w-[20px]" strokeWidth={1.8} />
              )}
              {cartState === "added" ? "Added" : cartState === "error" ? "Try Again" : "Add to Cart"}
            </button>

            <button
              type="button"
              onClick={(event) => void buyNow(event.currentTarget)}
              disabled={cartState === "loading"}
              className="col-span-2 row-start-2 flex h-14 items-center justify-center gap-2.5 rounded-[8px] border border-[#D97706] bg-[#F59E0B] px-4 text-[15px]! font-bold! tracking-[0.01em]! text-[#0B1F3A] shadow-[0_10px_28px_rgba(245,158,11,0.35)] transition-[transform,box-shadow,background-color] hover:-translate-y-px hover:bg-[#D97706] hover:shadow-[0_14px_32px_rgba(217,119,6,0.4)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B] active:translate-y-0 disabled:cursor-wait disabled:opacity-70 sm:col-span-1 sm:col-start-2 sm:row-start-1"
            >
              Buy Now
              <ArrowRight className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
            </button>

            <WishlistButton
              productId={product.id}
              productName={product.name}
              glyph="orbit"
              className="col-start-2 row-start-1 flex h-14 w-14 shrink-0 items-center justify-center rounded-[8px] border border-line bg-white text-ink transition-colors duration-150 hover:border-ink hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:col-start-3"
              iconClassName="h-[22px] w-[22px]"
            />
          </div>
          <p className="mt-3.5 text-[14px]! leading-6! text-muted">
            Add to cart to keep shopping, or choose Buy Now to go straight to delivery.
          </p>
        </div>
      )}

      {sizeGuideOpen && product.sizeGuide ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={product.sizeGuide.title}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/30 p-4"
          onClick={() => setSizeGuideOpen(false)}
        >
          <div
            className="relative w-full max-w-[500px] rounded-[8px] border border-line bg-white p-6 shadow-[0_24px_60px_rgba(16,24,40,0.18)] sm:p-7"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSizeGuideOpen(false)}
              aria-label="Close size guide"
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full text-ink transition-colors duration-150 hover:text-brand"
            >
              <CrossGlyph className="h-[18px] w-[18px]" strokeWidth={1.8} />
            </button>
            <h2 className="pr-10 text-[22px]! font-semibold! text-ink">{product.sizeGuide.title}</h2>
            <p className="mt-3 text-[14px]! leading-6! text-muted">{product.sizeGuide.intro}</p>
            <dl className="mt-5 divide-y divide-line border-y border-line">
              {product.sizeGuide.rows.map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-4 py-3 text-[14px]">
                  <dt className="font-semibold text-ink">{row.label}</dt>
                  <dd className="text-right text-muted">{row.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      ) : null}

      <BuyNowDialog
        product={product}
        open={buyDialogOpen}
        onClose={() => setBuyDialogOpen(false)}
        colorLabel={selectedColorLabel || undefined}
        sizeLabel={selectedSizeLabel || undefined}
        variantSku={selectedVariant?.sku}
        initialQuantity={cartQuantity}
        anchor={buyAnchor}
      />
    </div>
  );
}

function resolveVariant(
  variants: ProductVariant[],
  hasColors: boolean,
  hasSizes: boolean,
  color: string | null,
  size: string | null,
) {
  if (!variants.length) return null;

  const matches = variants.filter((variant) => {
    if (hasColors && variant.color !== null && variant.color !== color) return false;
    if (hasSizes && variant.size !== null && variant.size !== size) return false;
    return true;
  });

  return (
    matches.find((variant) => variant.color === color && variant.size === size) ??
    matches.find((variant) => variant.isDefault) ??
    matches[0] ??
    null
  );
}
