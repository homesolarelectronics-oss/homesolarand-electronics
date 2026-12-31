import type { Product } from "@/types";

export const PRODUCT_SORT_VALUES = [
  "default",
  "newest",
  "price-asc",
  "price-desc",
  "name-asc",
  "name-desc",
] as const;

export type ProductSort = (typeof PRODUCT_SORT_VALUES)[number];

export const PRODUCT_SORT_OPTIONS: Array<{ value: ProductSort; label: string }> = [
  { value: "default", label: "Featured" },
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "name-asc", label: "Name: A to Z" },
  { value: "name-desc", label: "Name: Z to A" },
];

export function parseProductSort(value: string | string[] | undefined): ProductSort {
  const raw = (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
  return (PRODUCT_SORT_VALUES as readonly string[]).includes(raw) ? (raw as ProductSort) : "default";
}

/** Map the storefront sort to a safe Mongo sort for category shelves. */
export function mongoSortFor(
  sort: ProductSort,
): Record<string, 1 | -1> {
  switch (sort) {
    case "newest":
      return { updatedAt: -1, name: 1 };
    case "price-desc":
      return { price: -1, name: 1 };
    case "price-asc":
      // Null prices sort first in ascending Mongo sorts, so callers use a
      // computed sort key instead.
      return { price: 1, name: 1 };
    case "name-asc":
      return { name: 1 };
    case "name-desc":
      return { name: -1 };
    default:
      return { createdAt: 1 };
  }
}

function effectivePrice(product: Product): number | null {
  const value = product.pricing?.effectivePrice ?? product.price;
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** In-memory sort for result lists that carry campaign pricing. */
export function sortProducts(products: Product[], sort: ProductSort): Product[] {
  if (sort === "default") return products;
  const list = [...products];
  if (sort === "price-asc" || sort === "price-desc") {
    const direction = sort === "price-asc" ? 1 : -1;
    list.sort((a, b) => {
      const left = effectivePrice(a);
      const right = effectivePrice(b);
      if (left === null && right === null) return a.name.localeCompare(b.name);
      if (left === null) return 1;
      if (right === null) return -1;
      if (left !== right) return (left - right) * direction;
      return a.name.localeCompare(b.name);
    });
    return list;
  }
  if (sort === "newest") {
    list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.name.localeCompare(b.name));
    return list;
  }
  if (sort === "name-desc") {
    list.sort((a, b) => b.name.localeCompare(a.name));
    return list;
  }
  list.sort((a, b) => a.name.localeCompare(b.name));
  return list;
}
