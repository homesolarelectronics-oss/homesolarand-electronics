"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Heart, RefreshCcw } from "lucide-react";

type WishlistState = { count: number };

const COMPARE_KEY = "compare:ids";

function readCompareCount() {
  if (typeof window === "undefined") return 0;
  try {
    const raw = window.localStorage.getItem(COMPARE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string" && id).length : 0;
  } catch {
    return 0;
  }
}

function subscribeCompare(onStoreChange: () => void) {
  const handler = () => onStoreChange();
  window.addEventListener("compare:changed", handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener("compare:changed", handler);
    window.removeEventListener("storage", handler);
  };
}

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
  showCompare = true,
  showAccount = true,
}: {
  labels?: { wishlist?: string; cart?: string };
  /** Kept for compatibility; wishlist icon is shown by default. */
  showWishlist?: boolean;
  showCompare?: boolean;
  showAccount?: boolean;
}) {
  const [wishlist, setWishlist] = useState<WishlistState>({ count: 0 });
  const compareCount = useSyncExternalStore(subscribeCompare, readCompareCount, () => 0);

  useEffect(() => {
    if (!showWishlist) return;
    let active = true;

    const load = async () => {
      try {
        const response = await fetch("/api/wishlist", { cache: "no-store" });
        if (!active || !response.ok) return;
        const data = (await response.json()) as WishlistState;
        setWishlist({ count: data.count ?? 0 });
      } catch {
        // Non-critical header counter.
      }
    };

    const onWishlistChanged = () => void load();
    void load();
    window.addEventListener("wishlist:changed", onWishlistChanged);
    return () => {
      active = false;
      window.removeEventListener("wishlist:changed", onWishlistChanged);
    };
  }, [showWishlist]);

  const badgeClass =
    "absolute -right-1.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#16a34a] px-1 text-[10px] font-bold leading-none text-white ring-2 ring-[#faf7f2]";

  const iconClass =
    "relative inline-flex h-9 w-9 items-center justify-center text-navy transition-colors hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

  return (
    <div className="flex shrink-0 items-center gap-4 sm:gap-5">
      {showCompare ? (
        <Link href="/compare" aria-label="Compare products" className={iconClass}>
          <span className="relative">
            <RefreshCcw className="h-[24px] w-[24px]" strokeWidth={1.8} aria-hidden="true" />
            <span className={badgeClass}>{compareCount}</span>
          </span>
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
