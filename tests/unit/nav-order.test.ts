import { describe, expect, it } from "vitest";
import {
  compareNavCategories,
  navPriorityRank,
  sortNavCategories,
} from "@/lib/catalog/nav-order";

const categories = [
  { slug: "solar-system", name: "Solar System", order: 2 },
  { slug: "electronics", name: "Electronics", order: 1 },
  { slug: "microcontrollers-boards", name: "Microcontrollers & Boards", order: 140 },
  { slug: "sensors-modules", name: "Sensors & Modules", order: 130 },
  { slug: "resistors", name: "Resistors", order: 10 },
  { slug: "accessories", name: "Accessories", order: 1 },
  { slug: "transistors", name: "Transistors", order: 12 },
  { slug: "solar-panels", name: "Solar Panels", order: 20 },
];

describe("sortNavCategories", () => {
  it("lists the priority category first", () => {
    const sorted = sortNavCategories(categories).map((category) => category.slug);
    expect(sorted[0]).toBe("accessories");
  });

  it("keeps every category and orders the rest by order then name", () => {
    const sorted = sortNavCategories(categories);
    expect(sorted.map((category) => category.slug)).toEqual([
      "accessories",
      "electronics",
      "solar-system",
      "resistors",
      "transistors",
      "solar-panels",
      "sensors-modules",
      "microcontrollers-boards",
    ]);
  });

  it("falls back to name when order ties", () => {
    const sorted = sortNavCategories([
      { slug: "b", name: "Beta", order: 5 },
      { slug: "a", name: "Alpha", order: 5 },
    ]);
    expect(sorted.map((category) => category.slug)).toEqual(["a", "b"]);
  });

  it("does not mutate the input array", () => {
    const input = [...categories];
    sortNavCategories(input);
    expect(input.map((category) => category.slug)).toEqual(categories.map((category) => category.slug));
  });
});

describe("navPriorityRank", () => {
  it("ranks configured categories ahead of the rest", () => {
    expect(navPriorityRank("accessories")).toBe(0);
    expect(navPriorityRank("resistors")).toBe(Number.MAX_SAFE_INTEGER);
    expect(navPriorityRank(null)).toBe(Number.MAX_SAFE_INTEGER);
  });
});

describe("compareNavCategories", () => {
  it("orders a priority category before a lower order one", () => {
    const accessories = { slug: "accessories", name: "Accessories", order: 195 };
    const panels = { slug: "solar-panels", name: "Solar Panels", order: 20 };
    expect(compareNavCategories(accessories, panels)).toBeLessThan(0);
    expect(compareNavCategories(panels, accessories)).toBeGreaterThan(0);
  });
});
