"use client";

import { useEffect } from "react";

/** Records a product view in the visitor's recently-viewed history. */
export function ProductViewTracker({ productId }: { productId: string }) {
  useEffect(() => {
    if (!productId) return;
    const controller = new AbortController();
    void fetch("/api/visit-history", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId }),
      keepalive: true,
      signal: controller.signal,
    }).catch(() => {
      // Tracking is best-effort and must never block browsing.
    });
    return () => controller.abort();
  }, [productId]);

  return null;
}
