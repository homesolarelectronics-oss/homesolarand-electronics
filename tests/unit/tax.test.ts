import { describe, expect, it } from "vitest";
import { RWANDA_VAT_RATE, resolveVatRate, vatAddedTo } from "@/lib/tax";

describe("VAT-added EBM calculation", () => {
  it("uses Rwanda's 18% VAT rate by default", () => {
    expect(RWANDA_VAT_RATE).toBe(18);
    expect(resolveVatRate(0)).toBe(18);
    expect(resolveVatRate(null)).toBe(18);
    expect(resolveVatRate(undefined)).toBe(18);
    expect(resolveVatRate(18)).toBe(18);
    expect(resolveVatRate(5)).toBe(5);
    expect(resolveVatRate(150)).toBe(100);
  });

  it("adds VAT on top of a net amount", () => {
    const at100k = vatAddedTo(100000, 18);
    expect(at100k).toEqual({ net: 100000, vat: 18000, gross: 118000, rate: 18 });

    const at118k = vatAddedTo(118000, 18);
    expect(at118k).toEqual({ net: 118000, vat: 21240, gross: 139240, rate: 18 });
  });

  it("rounds VAT to minor units without drifting", () => {
    const breakdown = vatAddedTo(99999.99, 18);
    expect(breakdown.vat).toBe(18000);
    expect(breakdown.gross).toBe(117999.99);
    expect(breakdown.net).toBe(99999.99);
  });

  it("handles zero or non-positive input", () => {
    expect(vatAddedTo(0, 18)).toEqual({ net: 0, vat: 0, gross: 0, rate: 18 });
    expect(vatAddedTo(-500, 18).gross).toBe(0);
    expect(vatAddedTo(1000, 0)).toEqual({ net: 1000, vat: 0, gross: 1000, rate: 0 });
  });

  it("increases the gross total by the VAT amount", () => {
    for (const net of [1000, 25000, 99999.99]) {
      const { vat, gross: total } = vatAddedTo(net, 18);
      expect(total).toBeGreaterThan(net);
      expect(vat).toBeGreaterThan(0);
      expect(total).toBeCloseTo(net + vat, 2);
    }
  });
});
