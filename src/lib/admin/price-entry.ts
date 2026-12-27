export type PriceEntryProduct = {
  id: string;
  name: string;
  image: string;
  fullImage: string;
  category: string;
  price: number | null;
  stock: number;
};

export type PriceEntryField = "price" | "quantity";

export type ParseResult<T> = { ok: true; value: T } | { ok: false; message: string };

export const MAX_PRICE_ENTRY_PRICE = 100_000_000;
export const MAX_PRICE_ENTRY_STOCK = 10_000_000;

function compactNumber(raw: string): string {
  return raw.trim().replace(/[,\s]/g, "");
}

/** Accepts blank (= price on request), whole numbers and decimals with commas/spaces. */
export function parsePriceInput(raw: string): ParseResult<number | null> {
  const normalized = compactNumber(raw);
  if (!normalized) return { ok: true, value: null };
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized)) {
    return { ok: false, message: "Enter a price using numbers only." };
  }
  const value = Number(normalized);
  if (!Number.isFinite(value) || value < 0) {
    return { ok: false, message: "Enter a price of 0 or more." };
  }
  if (value > MAX_PRICE_ENTRY_PRICE) {
    return { ok: false, message: "That price is too large." };
  }
  return { ok: true, value: Math.round(value * 100) / 100 };
}

/** Accepts blank (= zero stock) and whole numbers with commas/spaces. */
export function parseQuantityInput(raw: string): ParseResult<number> {
  const normalized = compactNumber(raw);
  if (!normalized) return { ok: true, value: 0 };
  if (!/^\d+$/.test(normalized)) {
    return { ok: false, message: "Enter a whole number." };
  }
  const value = Number(normalized);
  if (!Number.isSafeInteger(value) || value < 0) {
    return { ok: false, message: "Enter a quantity of 0 or more." };
  }
  if (value > MAX_PRICE_ENTRY_STOCK) {
    return { ok: false, message: "That quantity is too large." };
  }
  return { ok: true, value };
}

/** Null prices show as an empty cell, ready to type into. */
export function formatPriceInput(value: number | null): string {
  return value == null ? "" : String(value);
}

/** Zero stock shows as an empty cell, matching the unset catalogue rows. */
export function formatQuantityInput(value: number): string {
  return value > 0 ? String(value) : "";
}
