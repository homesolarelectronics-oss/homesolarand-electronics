"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error("Application error:", error instanceof Error ? error.message : "Unknown error");
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          fontFamily: "system-ui, -apple-system, sans-serif",
          background: "#ffffff",
          color: "#101828",
          padding: "24px",
          textAlign: "center",
        }}
      >
        <main>
          <h1 style={{ fontSize: "28px", fontWeight: 600, margin: 0 }}>Something went wrong</h1>
          <p style={{ marginTop: "12px", color: "#5b6472", fontSize: "14px", lineHeight: 1.6 }}>
            The application hit an unexpected error. Please try again.
          </p>
          <button
            type="button"
            onClick={() => retry()}
            style={{
              marginTop: "20px",
              height: "44px",
              padding: "0 28px",
              borderRadius: "9999px",
              border: 0,
              background: "#0b1f3a",
              color: "#ffffff",
              fontSize: "11px",
              fontWeight: 600,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
