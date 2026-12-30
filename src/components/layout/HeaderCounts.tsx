"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Heart, ShoppingCart } from "lucide-react";
import { useCurrency } from "@/components/currency/CurrencyProvider";

type CartState = { count: number; subtotal: number };
type WishlistState = { count: number };

function SignInIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="8.25" />
      <path d="M10 12h4.5" />
      <path d="m13 9.5 2.5 2.5-2.5 2.5" />
    </svg>
  );
}

export function HeaderCounts({
  labels,
  showWishlist = true,
  showCart = true,
  showAccount = true,
}: {
  labels?: { wishlist?: string; cart?: string };
  showWishlist?: boolean;
  showCart?: boolean;
  showAccount?: boolean;
}) {
  const { format } = useCurrency();
  const [wishlist, setWishlist] = useState<WishlistState>({ count: 0 });
  const [cart, setCart] = useState<CartState>({ count: 0, subtotal: 0 });

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const requests: Promise<Response>[] = [];
        if (showCart) requests.push(fetch("/api/cart", { cache: "no-store" }));
        if (showWishlist) requests.push(fetch("/api/wishlist", { cache: "no-store" }));

        const responses = await Promise.all(requests);
        if (!active) return;

        let i = 0;
        if (showCart) {
          const res = responses[i++];
          if (res?.ok) {
            const data = (await res.json()) as CartState;
            setCart({ count: data.count ?? 0, subtotal: data.subtotal ?? 0 });
          }
        }
        if (showWishlist) {
          const res = responses[i++];
          if (res?.ok) {
            const data = (await res.json()) as WishlistState;
            setWishlist({ count: data.count ?? 0 });
          }
        }
      } catch {
        // Non-critical header counter.
      }
    };

    const onCartChanged = () => void load();
    const onWishlistChanged = () => void load();

    void load();
    window.addEventListener("cart:changed", onCartChanged);
    window.addEventListener("wishlist:changed", onWishlistChanged);

    return () => {
      active = false;
      window.removeEventListener("cart:changed", onCartChanged);
      window.removeEventListener("wishlist:changed", onWishlistChanged);
    };
  }, [showCart, showWishlist]);

  const badgeClass =
    "absolute -right-1.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#16a34a] px-1 text-[10px] font-bold leading-none text-white ring-2 ring-[#faf7f2]";

  const iconClass =
    "relative inline-flex h-9 w-9 items-center justify-center text-navy transition-colors hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

  return (
    <div className="flex shrink-0 items-center gap-4 sm:gap-5">
      {showCart ? (
        <Link href="/cart" aria-label={labels?.cart ?? "Cart"} className="group flex items-center gap-2 text-navy transition-colors hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
          <span className={iconClass}>
            <span className="relative">
              <ShoppingCart className="h-[24px] w-[24px]" strokeWidth={1.8} aria-hidden="true" />
              <span className={badgeClass}>{cart.count}</span>
            </span>
          </span>
          {cart.count > 0 ? (
            <span className="hidden text-[13px] font-semibold tracking-[0.01em] text-navy group-hover:text-brand sm:inline">
              {format(cart.subtotal)}
            </span>
          ) : null}
        </Link>
      ) : null}

      {showWishlist ? (
        <Link
          href="/wishlist"
          aria-label={labels?.wishlist ?? "Wishlist"}
          className={iconClass}
        >
          <span className="relative">
            <Heart className="h-[24px] w-[24px]" strokeWidth={1.8} aria-hidden="true" />
            <span className={badgeClass}>{wishlist.count}</span>
          </span>
        </Link>
      ) : null}

      {showAccount ? (
        <Link href="/login" aria-label="Sign in" className={iconClass}>
          <SignInIcon className="h-[28px] w-[28px]" />
        </Link>
      ) : null}
    </div>
  );
}
