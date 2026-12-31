import { describe, expect, it } from "vitest";
import { hasValidOrigin, safeEqual } from "@/lib/request-security";

function request(headers: Record<string, string>) {
  return new Request("https://shop.example.com/api/cart", { headers });
}

describe("safeEqual", () => {
  it("matches identical secrets and rejects different ones", () => {
    expect(safeEqual("secret-value", "secret-value")).toBe(true);
    expect(safeEqual("secret-value", "secret-valuE")).toBe(false);
  });

  it("rejects empty values", () => {
    expect(safeEqual("", "")).toBe(false);
    expect(safeEqual("value", "")).toBe(false);
  });
});

describe("hasValidOrigin", () => {
  it("accepts same-host origins, including a forwarded host", () => {
    expect(hasValidOrigin(request({ origin: "https://shop.example.com", host: "shop.example.com" }))).toBe(true);
    expect(
      hasValidOrigin(
        request({
          origin: "https://shop.example.com",
          host: "internal:3000",
          "x-forwarded-host": "shop.example.com, proxy.internal",
        }),
      ),
    ).toBe(true);
  });

  it("rejects cross-host and malformed origins", () => {
    expect(hasValidOrigin(request({ origin: "https://evil.example", host: "shop.example.com" }))).toBe(false);
    expect(hasValidOrigin(request({ origin: "not a url", host: "shop.example.com" }))).toBe(false);
    expect(hasValidOrigin(request({ origin: "https://shop.example.com" }))).toBe(false);
  });

  it("allows a missing origin unless it is required", () => {
    expect(hasValidOrigin(request({ host: "shop.example.com" }))).toBe(true);
    expect(
      hasValidOrigin(request({ host: "shop.example.com" }), { requireOrigin: true }),
    ).toBe(false);
  });
});
