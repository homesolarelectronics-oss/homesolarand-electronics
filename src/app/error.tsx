"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error("Page render error:", error instanceof Error ? error.message : "Unknown error");
  }, [error]);

  return (
    <main
      id="main-content"
      className="container-page flex min-h-[52vh] flex-col items-center justify-center py-16 text-center"
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brand">Error</p>
      <h1 className="mt-3 text-[36px] font-semibold tracking-[-0.03em] text-ink sm:text-[40px]">
        Something went wrong
      </h1>
      <p className="mt-3 max-w-[420px] text-[13px] leading-6 text-muted">
        We could not load this page. Please try again, or return to the homepage.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={() => retry()}
          className="inline-flex h-11 items-center rounded-full bg-navy px-7 text-[10px] font-semibold uppercase tracking-[0.14em] text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          Try again
        </button>
        <Link
          href="/"
          className="inline-flex h-11 items-center rounded-full border border-line px-7 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          Back home
        </Link>
      </div>
    </main>
  );
}
