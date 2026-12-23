import { describe, expect, it } from "vitest";
import { resolveBannerYear } from "@/lib/banner-copy";

describe("resolveBannerYear", () => {
  it("replaces the year token with the provided year", () => {
    expect(resolveBannerYear("{year} Collection", 2026)).toBe("2026 Collection");
  });

  it("replaces repeated tokens case-insensitively", () => {
    expect(resolveBannerYear("{year} Collection {YEAR}", 2027)).toBe("2027 Collection 2027");
  });

  it("leaves copy without a token untouched", () => {
    expect(resolveBannerYear("Solar System Collection", 2026)).toBe("Solar System Collection");
  });

  it("defaults to the current calendar year", () => {
    expect(resolveBannerYear("{year} Collection")).toBe(`${new Date().getFullYear()} Collection`);
  });
});
