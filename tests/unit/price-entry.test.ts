import { describe, expect, it } from "vitest";
import {
  filterPriceEntryProducts,
  formatPriceInput,
  formatQuantityInput,
  parsePriceInput,
  parseQuantityInput,
  type PriceEntryProduct,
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

describe("price entry filters", () => {
  const products: PriceEntryProduct[] = [
    {
      id: "1",
      name: "Solar Panel 200W",
      image: "",
      fullImage: "",
      category: "Solar Panels",
      categoryId: "cat-panels",
      superCategoryId: "super-solar",
      price: null,
      stock: 0,
    },
    {
      id: "2",
      name: "Battery 100Ah",
      image: "",
      fullImage: "",
      category: "Batteries",
      categoryId: "cat-batteries",
      superCategoryId: "super-solar",
      price: 150,
      stock: 4,
    },
    {
      id: "3",
      name: "Resistor 10k",
      image: "",
      fullImage: "",
      category: "Resistors",
      categoryId: "cat-resistors",
      superCategoryId: "super-electronics",
      price: 2,
      stock: 0,
    },
    {
      id: "4",
      name: "MOSFET 30V",
      image: "",
      fullImage: "",
      category: "Transistors",
      categoryId: "cat-transistors",
      superCategoryId: "super-electronics",
      price: null,
      stock: 12,
    },
  ];
  const noFilters = {
    query: "",
    superCategoryId: "",
    categoryId: "",
    missingPrice: false,
    missingQuantity: false,
  };
  const ids = (filters: Partial<typeof noFilters>) =>
    filterPriceEntryProducts(products, { ...noFilters, ...filters }).map((product) => product.id);

  it("filters by super category and flat category", () => {
    expect(ids({ superCategoryId: "super-solar" })).toEqual(["1", "2"]);
    expect(ids({ superCategoryId: "super-electronics" })).toEqual(["3", "4"]);
    expect(ids({ categoryId: "cat-batteries" })).toEqual(["2"]);
    expect(ids({ superCategoryId: "super-electronics", categoryId: "cat-batteries" })).toEqual([]);
  });

  it("filters products with no price or no quantity, alone or combined", () => {
    expect(ids({ missingPrice: true })).toEqual(["1", "4"]);
    expect(ids({ missingQuantity: true })).toEqual(["1", "3"]);
    expect(ids({ missingPrice: true, missingQuantity: true })).toEqual(["1"]);
    expect(ids({ superCategoryId: "super-electronics", missingPrice: true })).toEqual(["4"]);
  });

  it("matches the search text against product and category names", () => {
    expect(ids({ query: "battery" })).toEqual(["2"]);
    expect(ids({ query: "resist" })).toEqual(["3"]);
    expect(ids({ query: "missing" })).toEqual([]);
  });
});
