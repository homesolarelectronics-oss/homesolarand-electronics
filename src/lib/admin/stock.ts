export type StockPublishStatus = "draft" | "active" | "archived";
export type StockLevel = "in_stock" | "low_stock" | "out_of_stock";

export type StockRow = {
  id: string;
  sku: string;
  name: string;
  slug: string;
  image?: string;
  categoryId: string;
  categoryName: string;
  publishStatus: StockPublishStatus;
  stock: number;
  unit: string;
  lowStockThreshold: number | null;
  costPrice: number | null;
  price: number | null;
  supplier: string;
  location: string;
  note: string;
  updatedAt: string;
};

export type ClientStockRow = StockRow & {
  clientKey: string;
  isNew: boolean;
  syncToken: number;
};

export type StockCategoryOption = {
  id: string;
  name: string;
  parentName: string | null;
};

export type StockMovementRow = {
  id: string;
  productName: string;
  delta: number;
  stockAfter: number;
  reason: string;
  note: string;
  actorEmail: string;
  createdAt: string;
};

export type StockDraftValues = {
  sku: string;
  name: string;
  categoryId: string;
  publishStatus: StockPublishStatus;
  stock: string;
  unit: string;
  lowStockThreshold: string;
  costPrice: string;
  price: string;
  supplier: string;
  location: string;
  note: string;
};

export type StockItemInput = {
  sku: string;
  name: string;
  categoryId: string;
  publishStatus: StockPublishStatus;
  stock: number;
  unit: string;
  lowStockThreshold: number | null;
  costPrice: number | null;
  price: number | null;
  supplier: string;
  location: string;
  note: string;
};

export type StockImportRow = {
  id?: string;
  sku: string;
  name: string;
  category: string;
  /** Undefined when the sheet has no website status column/value: keep if updating, Stock only if new. */
  publishStatus?: StockPublishStatus;
  /** Undefined when the stock column is absent from the sheet: keep existing stock. */
  stock?: number;
  unit?: string;
  /** Undefined when the column is absent: keep existing minimum level. */
  lowStockThreshold?: number | null;
  /** Undefined when the column is absent: keep existing cost price. */
  costPrice?: number | null;
  /** Undefined when the column is absent: keep existing selling price. */
  price?: number | null;
  supplier?: string;
  location?: string;
  note?: string;
};

export type StockBulkAction = "publish" | "draft" | "archive" | "restore" | "delete";

export type StockFilters = {
  query: string;
  categoryId: string;
  level: "" | StockLevel;
  publish: "" | StockPublishStatus;
};

export type StockSummary = {
  totalItems: number;
  activeItems: number;
  units: number;
  costValue: number;
  retailValue: number;
  lowCount: number;
  outCount: number;
  draftCount: number;
  publishedCount: number;
  archivedCount: number;
};

export type CategoryStockSummary = {
  categoryId: string;
  categoryName: string;
  items: number;
  units: number;
  costValue: number;
  retailValue: number;
  lowCount: number;
  outCount: number;
  stockOnlyCount: number;
};

export type ParseResult<T> = { ok: true; value: T } | { ok: false; message: string };

export const STOCK_PUBLISH_LABELS: Record<StockPublishStatus, string> = {
  active: "Published",
  draft: "Stock only",
  archived: "Archived",
};

export const STOCK_LEVEL_LABELS: Record<StockLevel, string> = {
  in_stock: "In stock",
  low_stock: "Low stock",
  out_of_stock: "Out of stock",
};

export const MAX_STOCK_QUANTITY = 10_000_000;
export const MAX_STOCK_MONEY = 100_000_000;

export const STOCK_EXPORT_HEADERS = [
  "ID",
  "SKU",
  "Name",
  "Category",
  "Website status",
  "Stock",
  "Unit",
  "Min level",
  "Cost price",
  "Selling price",
  "Supplier",
  "Location",
  "Notes",
] as const;

export const STOCK_IMPORT_FIELDS = [
  "id",
  "sku",
  "name",
  "category",
  "publishStatus",
  "stock",
  "unit",
  "lowStockThreshold",
  "costPrice",
  "price",
  "supplier",
  "location",
  "note",
] as const;

type StockImportField = (typeof STOCK_IMPORT_FIELDS)[number];

const HEADER_ALIASES: Record<string, StockImportField> = {
  id: "id",
  record_id: "id",
  product_id: "id",
  stock_id: "id",
  sku: "sku",
  stock_code: "sku",
  stockcode: "sku",
  code: "sku",
  item_code: "sku",
  name: "name",
  item: "name",
  item_name: "name",
  product: "name",
  product_name: "name",
  title: "name",
  category: "category",
  category_name: "category",
  categoryname: "category",
  website_status: "publishStatus",
  publish_status: "publishStatus",
  websitestatus: "publishStatus",
  visibility: "publishStatus",
  listed: "publishStatus",
  status: "publishStatus",
  stock: "stock",
  quantity: "stock",
  qty: "stock",
  stock_qty: "stock",
  stock_quantity: "stock",
  on_hand: "stock",
  stock_on_hand: "stock",
  unit: "unit",
  units: "unit",
  uom: "unit",
  min_level: "lowStockThreshold",
  minimum: "lowStockThreshold",
  minimum_level: "lowStockThreshold",
  low_stock_threshold: "lowStockThreshold",
  lowstockthreshold: "lowStockThreshold",
  reorder_level: "lowStockThreshold",
  threshold: "lowStockThreshold",
  cost_price: "costPrice",
  cost: "costPrice",
  unit_cost: "costPrice",
  buying_price: "costPrice",
  buy_price: "costPrice",
  selling_price: "price",
  price: "price",
  unit_price: "price",
  retail_price: "price",
  sale_price: "price",
  supplier: "supplier",
  vendor: "supplier",
  location: "location",
  shelf: "location",
  shelf_location: "location",
  storage: "location",
  storage_location: "location",
  warehouse: "location",
  note: "note",
  notes: "note",
  stock_notes: "note",
  stock_note: "note",
  comment: "note",
  comments: "note",
};

export function stockLevelFor(stock: number, threshold: number | null | undefined): StockLevel {
  const limit = threshold ?? 5;
  if (stock <= 0) return "out_of_stock";
  if (stock <= limit) return "low_stock";
  return "in_stock";
}

export function formatStockMoney(value: number, symbol: string) {
  const amount = value.toLocaleString("en-US", { maximumFractionDigits: 2 });
  return symbol ? `${symbol} ${amount}` : amount;
}

/** Deterministic UTC timestamp so server rendering and hydration always agree. */
export function formatStockDateTime(iso: string | null | undefined) {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toISOString().slice(0, 16).replace("T", " ");
}

export function stockDraftFromRow(row: StockRow): StockDraftValues {
  return {
    sku: row.sku ?? "",
    name: row.name,
    categoryId: row.categoryId ?? "",
    publishStatus: row.publishStatus,
    stock: String(row.stock ?? 0),
    unit: row.unit || "pcs",
    lowStockThreshold: row.lowStockThreshold == null ? "" : String(row.lowStockThreshold),
    costPrice: row.costPrice == null ? "" : String(row.costPrice),
    price: row.price == null ? "" : String(row.price),
    supplier: row.supplier ?? "",
    location: row.location ?? "",
    note: row.note ?? "",
  };
}

export function emptyStockDraft(overrides: Partial<StockDraftValues> = {}): StockDraftValues {
  return {
    sku: "",
    name: "",
    categoryId: "",
    publishStatus: "draft",
    stock: "0",
    unit: "pcs",
    lowStockThreshold: "5",
    costPrice: "",
    price: "",
    supplier: "",
    location: "",
    note: "",
    ...overrides,
  };
}

export function draftToStockItemInput(draft: StockDraftValues): ParseResult<StockItemInput> {
  const name = draft.name.trim();
  if (name.length < 2) return { ok: false, message: "Enter an item name (at least 2 characters)." };
  if (name.length > 200) return { ok: false, message: "Item name must be 200 characters or fewer." };

  const sku = draft.sku.trim();
  if (sku.length > 80) return { ok: false, message: "SKU must be 80 characters or fewer." };

  const unit = draft.unit.trim() || "pcs";
  if (unit.length > 40) return { ok: false, message: "Unit must be 40 characters or fewer." };

  const supplier = draft.supplier.trim();
  if (supplier.length > 160) return { ok: false, message: "Supplier must be 160 characters or fewer." };
  const location = draft.location.trim();
  if (location.length > 160) return { ok: false, message: "Location must be 160 characters or fewer." };
  const note = draft.note.trim();
  if (note.length > 1000) return { ok: false, message: "Notes must be 1,000 characters or fewer." };

  if (!["draft", "active", "archived"].includes(draft.publishStatus)) {
    return { ok: false, message: "Choose a valid website status." };
  }

  const stock = parseStockQuantity(draft.stock);
  if (!stock.ok) return stock;
  const lowStockThreshold = parseOptionalWholeNumber(draft.lowStockThreshold);
  if (!lowStockThreshold.ok) return lowStockThreshold;
  const costPrice = parseOptionalMoney(draft.costPrice, "Cost price");
  if (!costPrice.ok) return costPrice;
  const price = parseOptionalMoney(draft.price, "Selling price");
  if (!price.ok) return price;

  return {
    ok: true,
    value: {
      sku,
      name,
      categoryId: draft.categoryId.trim(),
      publishStatus: draft.publishStatus,
      stock: stock.value,
      unit,
      lowStockThreshold: lowStockThreshold.value,
      costPrice: costPrice.value,
      price: price.value,
      supplier,
      location,
      note,
    },
  };
}

export function hasMeaningfulStockDraft(draft: StockDraftValues) {
  return Boolean(
    draft.name.trim() ||
      draft.sku.trim() ||
      draft.supplier.trim() ||
      draft.location.trim() ||
      draft.note.trim() ||
      (draft.stock.trim() && draft.stock.trim() !== "0") ||
      draft.costPrice.trim() ||
      draft.price.trim(),
  );
}

function compactNumber(raw: string) {
  return raw.trim().replace(/[,\s]/g, "");
}

export function parseOptionalMoney(raw: string, label = "Amount"): ParseResult<number | null> {
  const normalized = compactNumber(raw);
  if (!normalized) return { ok: true, value: null };
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized)) {
    return { ok: false, message: `${label} must be a number.` };
  }
  const value = Number(normalized);
  if (!Number.isFinite(value) || value < 0) {
    return { ok: false, message: `${label} cannot be negative.` };
  }
  if (value > MAX_STOCK_MONEY) return { ok: false, message: `${label} is too large.` };
  return { ok: true, value: Math.round(value * 100) / 100 };
}

export function parseStockQuantity(raw: string): ParseResult<number> {
  const normalized = compactNumber(raw);
  if (!normalized) return { ok: true, value: 0 };
  if (!/^\d+$/.test(normalized)) return { ok: false, message: "Stock must be a whole number." };
  const value = Number(normalized);
  if (!Number.isSafeInteger(value) || value < 0) {
    return { ok: false, message: "Stock cannot be negative." };
  }
  if (value > MAX_STOCK_QUANTITY) return { ok: false, message: "Stock quantity is too large." };
  return { ok: true, value };
}

export function parseOptionalWholeNumber(raw: string): ParseResult<number | null> {
  const normalized = compactNumber(raw);
  if (!normalized) return { ok: true, value: null };
  if (!/^\d+$/.test(normalized)) return { ok: false, message: "Minimum level must be a whole number." };
  const value = Number(normalized);
  if (!Number.isSafeInteger(value) || value < 0) {
    return { ok: false, message: "Minimum level cannot be negative." };
  }
  if (value > 1_000_000) return { ok: false, message: "Minimum level is too large." };
  return { ok: true, value };
}

export function filterStockRows(rows: StockRow[], filters: StockFilters): StockRow[] {
  const needle = filters.query.trim().toLowerCase();
  return rows.filter((row) => {
    if (filters.categoryId && row.categoryId !== filters.categoryId) return false;
    if (filters.publish && row.publishStatus !== filters.publish) return false;
    if (filters.level && stockLevelFor(row.stock, row.lowStockThreshold) !== filters.level) return false;
    if (needle) {
      const haystack = [
        row.name,
        row.sku,
        row.categoryName,
        row.supplier,
        row.location,
        row.note,
        row.unit,
        row.slug,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(needle)) return false;
    }
    return true;
  });
}

export function summarizeStock(rows: StockRow[]): StockSummary {
  const active = rows.filter((row) => row.publishStatus !== "archived");
  let units = 0;
  let costValue = 0;
  let retailValue = 0;
  let lowCount = 0;
  let outCount = 0;
  let draftCount = 0;
  let publishedCount = 0;
  let archivedCount = 0;

  for (const row of rows) {
    if (row.publishStatus === "draft") draftCount += 1;
    else if (row.publishStatus === "active") publishedCount += 1;
    else archivedCount += 1;
  }

  for (const row of active) {
    units += row.stock;
    costValue += row.stock * (row.costPrice ?? 0);
    retailValue += row.stock * (row.price ?? 0);
    const level = stockLevelFor(row.stock, row.lowStockThreshold);
    if (level === "out_of_stock") outCount += 1;
    else if (level === "low_stock") lowCount += 1;
  }

  return {
    totalItems: rows.length,
    activeItems: active.length,
    units,
    costValue,
    retailValue,
    lowCount,
    outCount,
    draftCount,
    publishedCount,
    archivedCount,
  };
}

export function summarizeStockByCategory(rows: StockRow[]): CategoryStockSummary[] {
  const buckets = new Map<string, CategoryStockSummary>();
  for (const row of rows) {
    if (row.publishStatus === "archived") continue;
    const key = row.categoryId || "uncategorised";
    const bucket =
      buckets.get(key) ??
      {
        categoryId: key,
        categoryName: row.categoryName || "Uncategorised",
        items: 0,
        units: 0,
        costValue: 0,
        retailValue: 0,
        lowCount: 0,
        outCount: 0,
        stockOnlyCount: 0,
      };
    bucket.items += 1;
    bucket.units += row.stock;
    bucket.costValue += row.stock * (row.costPrice ?? 0);
    bucket.retailValue += row.stock * (row.price ?? 0);
    const level = stockLevelFor(row.stock, row.lowStockThreshold);
    if (level === "out_of_stock") bucket.outCount += 1;
    else if (level === "low_stock") bucket.lowCount += 1;
    if (row.publishStatus === "draft") bucket.stockOnlyCount += 1;
    buckets.set(key, bucket);
  }
  return [...buckets.values()].sort(
    (a, b) =>
      b.costValue - a.costValue ||
      b.retailValue - a.retailValue ||
      a.categoryName.localeCompare(b.categoryName),
  );
}

export function stockRowsToMatrix(rows: StockRow[]): Array<Array<string | number>> {
  return [
    [...STOCK_EXPORT_HEADERS],
    ...rows.map((row) => [
      row.id,
      row.sku,
      row.name,
      row.categoryName,
      STOCK_PUBLISH_LABELS[row.publishStatus],
      row.stock,
      row.unit,
      row.lowStockThreshold ?? "",
      row.costPrice ?? "",
      row.price ?? "",
      row.supplier,
      row.location,
      row.note,
    ]),
  ];
}

export function matrixToCsv(matrix: Array<Array<string | number>>) {
  return matrix
    .map((row) =>
      row
        .map((value) => {
          const text = value == null ? "" : String(value);
          return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
        })
        .join(","),
    )
    .join("\r\n");
}

function normalizeHeader(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function parseImportStatus(raw: string): ParseResult<StockPublishStatus | undefined> {
  const normalized = raw.trim().toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ");
  if (!normalized) return { ok: true, value: undefined };
  if (["active", "published", "publish", "live", "yes", "true", "on website", "listed"].includes(normalized)) {
    return { ok: true, value: "active" };
  }
  if (
    ["draft", "stock only", "stockonly", "not on website", "unpublished", "hidden", "offline", "no", "false"].includes(
      normalized,
    )
  ) {
    return { ok: true, value: "draft" };
  }
  if (["archived", "archive", "archived stock"].includes(normalized)) {
    return { ok: true, value: "archived" };
  }
  return { ok: false, message: "Website status must be Stock only, Published or Archived." };
}

function parseImportMoney(raw: string, label: string): ParseResult<number | null> {
  return parseOptionalMoney(raw, label);
}

function cellText(value: unknown) {
  if (value == null) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  return String(value).trim();
}

function detectHeaderRow(cells: string[]) {
  const normalized = cells.map(normalizeHeader);
  const recognized = normalized.filter((header) => header in HEADER_ALIASES);
  if (!recognized.length) return false;
  const hasNameHeader = normalized.some((header) =>
    ["name", "item", "item_name", "product", "product_name"].includes(header),
  );
  if (cells.filter((cell) => cell.trim()).length === 1) return hasNameHeader;
  return recognized.length >= 2 && hasNameHeader;
}

/**
 * Turns a table copied from Excel (or read from XLSX/CSV) into stock items.
 * A header row is detected automatically; without one, columns are read in the
 * same order as the exported template.
 */
export function parseStockMatrix(input: unknown[][]): { rows: StockImportRow[]; errors: string[] } {
  const matrix = input
    .map((row) => (Array.isArray(row) ? row.map(cellText) : []))
    .filter((row) => row.some((cell) => cell.trim() !== ""));
  if (!matrix.length) return { rows: [], errors: ["The sheet is empty."] };

  const headerMode = detectHeaderRow(matrix[0]);
  const columnByField = new Map<StockImportField, number>();
  let startIndex = 0;

  if (headerMode) {
    matrix[0].forEach((cell, index) => {
      const field = HEADER_ALIASES[normalizeHeader(cell)];
      if (field && !columnByField.has(field)) columnByField.set(field, index);
    });
    startIndex = 1;
  } else {
    STOCK_IMPORT_FIELDS.forEach((field, index) => columnByField.set(field, index));
  }

  if (!columnByField.has("name")) {
    return { rows: [], errors: ["The sheet needs a Name column (or use the exported template order)."] };
  }

  const rows: StockImportRow[] = [];
  const errors: string[] = [];

  for (let index = startIndex; index < matrix.length; index += 1) {
    const cells = matrix[index];
    if (!cells.some((cell) => cell.trim() !== "")) continue;
    const line = index + 1;

    const read = (field: StockImportField) => {
      const column = columnByField.get(field);
      return column == null ? "" : (cells[column] ?? "").trim();
    };
    /** Undefined means the column was not part of the sheet at all. */
    const readOptional = (field: StockImportField) => {
      const column = columnByField.get(field);
      if (column == null) return undefined;
      return (cells[column] ?? "").trim();
    };

    const idRaw = read("id");
    let id: string | undefined;
    if (idRaw) {
      if (!/^[a-f\d]{24}$/i.test(idRaw)) {
        errors.push(`Line ${line}: ID "${idRaw}" is not a valid record ID.`);
        continue;
      }
      id = idRaw;
    }

    const name = read("name");
    if (name.length < 2) {
      errors.push(`Line ${line}: name is required (at least 2 characters).`);
      continue;
    }
    if (name.length > 200) {
      errors.push(`Line ${line}: name must be 200 characters or fewer.`);
      continue;
    }

    const sku = read("sku");
    if (sku.length > 80) {
      errors.push(`Line ${line}: SKU must be 80 characters or fewer.`);
      continue;
    }
    const category = read("category").slice(0, 160);
    const unitRaw = readOptional("unit");
    const supplier = readOptional("supplier");
    const location = readOptional("location");
    const note = readOptional("note");

    const publishStatusRaw = readOptional("publishStatus");
    const publishStatus = parseImportStatus(publishStatusRaw ?? "");
    if (!publishStatus.ok) {
      errors.push(`Line ${line}: ${publishStatus.message}`);
      continue;
    }
    const stockRaw = readOptional("stock");
    const stock = stockRaw === undefined ? { ok: true as const, value: undefined } : parseStockQuantity(stockRaw);
    if (!stock.ok) {
      errors.push(`Line ${line}: ${stock.message}`);
      continue;
    }
    const thresholdRaw = readOptional("lowStockThreshold");
    const lowStockThreshold =
      thresholdRaw === undefined
        ? { ok: true as const, value: undefined }
        : parseOptionalWholeNumber(thresholdRaw);
    if (!lowStockThreshold.ok) {
      errors.push(`Line ${line}: ${lowStockThreshold.message}`);
      continue;
    }
    const costRaw = readOptional("costPrice");
    const costPrice =
      costRaw === undefined ? { ok: true as const, value: undefined } : parseImportMoney(costRaw, "Cost price");
    if (!costPrice.ok) {
      errors.push(`Line ${line}: ${costPrice.message}`);
      continue;
    }
    const priceRaw = readOptional("price");
    const price =
      priceRaw === undefined ? { ok: true as const, value: undefined } : parseImportMoney(priceRaw, "Selling price");
    if (!price.ok) {
      errors.push(`Line ${line}: ${price.message}`);
      continue;
    }

    rows.push({
      ...(id ? { id } : {}),
      sku,
      name,
      category,
      ...(publishStatus.value ? { publishStatus: publishStatus.value } : {}),
      ...(stock.value !== undefined ? { stock: stock.value } : {}),
      ...(unitRaw !== undefined ? { unit: unitRaw.slice(0, 40) } : {}),
      ...(lowStockThreshold.value !== undefined
        ? { lowStockThreshold: lowStockThreshold.value }
        : {}),
      ...(costPrice.value !== undefined ? { costPrice: costPrice.value } : {}),
      ...(price.value !== undefined ? { price: price.value } : {}),
      ...(supplier !== undefined ? { supplier: supplier.slice(0, 160) } : {}),
      ...(location !== undefined ? { location: location.slice(0, 160) } : {}),
      ...(note !== undefined ? { note: note.slice(0, 1000) } : {}),
    });
  }

  if (rows.length > 500) {
    return { rows: [], errors: ["Import at most 500 rows at a time. Split the sheet and import it in batches."] };
  }
  return { rows, errors };
}

function parseDelimitedRows(input: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const text = input.replace(/\r\n?/g, "\n");

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        field += character;
      }
      continue;
    }
    if (character === '"' && field === "") {
      quoted = true;
    } else if (character === delimiter) {
      row.push(field);
      field = "";
    } else if (character === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += character;
    }
  }

  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/** Parses tab-separated cells copied from an Excel selection (quoted cells supported). */
export function parseClipboardRows(text: string): string[][] {
  return parseDelimitedRows(text, "\t");
}

function countOutsideQuotes(line: string, delimiter: string) {
  let count = 0;
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];
    if (character === '"') {
      if (quoted && line[index + 1] === '"') index += 1;
      else quoted = !quoted;
    } else if (!quoted && character === delimiter) {
      count += 1;
    }
  }
  return count;
}

/**
 * Parses pasted text from Excel (tabs) or a CSV/TSV export (the delimiter is
 * detected from the first non-empty line).
 */
export function parseStockPastedText(text: string): string[][] {
  const firstLine =
    text
      .replace(/\r\n?/g, "\n")
      .split("\n")
      .find((line) => line.trim() !== "") ?? "";
  const delimiter =
    countOutsideQuotes(firstLine, "\t") > 0
      ? "\t"
      : countOutsideQuotes(firstLine, ",") > 0
        ? ","
        : countOutsideQuotes(firstLine, ";") > 0
          ? ";"
          : "\t";
  return parseDelimitedRows(text, delimiter);
}
