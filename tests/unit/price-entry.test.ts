import { describe, expect, it } from "vitest";
import {
  formatPriceInput,
  formatQuantityInput,
  parsePriceInput,
  parseQuantityInput,
} from "@/lib/admin/price-entry";

describe("price entry parsers", () => {
  it("treats an empty price as price on request and an empty quantity as zero", () => {
    expect(parsePriceInput("")).toEqual({ ok: true, value: null });
    expect(parsePriceInput("   ")).toEqual({ ok: true, value: null });
    expect(parseQuantityInput("")).toEqual({ ok: true, value: 0 });
    expect(parseQuantityInput("  ")).toEqual({ ok: true, value: 0 });
  });

  it("accepts prices with commas, spaces and decimals", () => {
    expect(parsePriceInput("12,500")).toEqual({ ok: true, value: 12500 });
    expect(parsePriceInput("1 250.50")).toEqual({ ok: true, value: 1250.5 });
    expect(parsePriceInput(".5")).toEqual({ ok: true, value: 0.5 });
    expect(parsePriceInput("12.")).toEqual({ ok: true, value: 12 });
    expect(parsePriceInput("19.999")).toEqual({ ok: true, value: 20 });
  });

  it("rejects invalid prices", () => {
    for (const value of ["abc", "-5", "12.3.4", "1e5", "12a"]) {
      expect(parsePriceInput(value).ok).toBe(false);
    }
    expect(parsePriceInput("100000001").ok).toBe(false);
  });

  it("accepts whole-number quantities with commas or spaces", () => {
    expect(parseQuantityInput("25")).toEqual({ ok: true, value: 25 });
    expect(parseQuantityInput("1,200")).toEqual({ ok: true, value: 1200 });
    expect(parseQuantityInput("0")).toEqual({ ok: true, value: 0 });
  });

  it("rejects fractional, negative or oversized quantities", () => {
    for (const value of ["1.5", "-2", "abc", "2,5.5"]) {
      expect(parseQuantityInput(value).ok).toBe(false);
    }
    expect(parseQuantityInput("10000001").ok).toBe(false);
  });

  it("formats unset cells as blanks", () => {
    expect(formatPriceInput(null)).toBe("");
    expect(formatPriceInput(0)).toBe("0");
    expect(formatPriceInput(1250.5)).toBe("1250.5");
    expect(formatQuantityInput(0)).toBe("");
    expect(formatQuantityInput(25)).toBe("25");
  });
});
