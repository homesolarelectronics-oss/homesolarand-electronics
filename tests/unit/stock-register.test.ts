import { describe, expect, it } from "vitest";
import {
  draftToStockItemInput,
  emptyStockDraft,
  filterStockRows,
  matrixToCsv,
  parseClipboardRows,
  parseOptionalMoney,
  parseOptionalWholeNumber,
  parseStockMatrix,
  parseStockPastedText,
  parseStockQuantity,
  stockDraftFromRow,
  stockLevelFor,
  stockRowsToMatrix,
  summarizeStock,
  summarizeStockByCategory,
  type StockRow,
} from "@/lib/admin/stock";

function makeRow(overrides: Partial<StockRow> = {}): StockRow {
  return {
    id: "64b7f0c2a1b2c3d4e5f60718",
    sku: "SP-200",
    name: "Solar panel 200W",
    slug: "solar-panel-200w",
    categoryId: "64b7f0c2a1b2c3d4e5f60719",
    categoryName: "Solar panels",
    publishStatus: "active",
    stock: 10,
    unit: "pcs",
    lowStockThreshold: 5,
    costPrice: 100,
    price: 150,
    supplier: "Supplier A",
    location: "Store A",
    note: "Top shelf",
    updatedAt: "2026-01-01T10:00:00.000Z",
    ...overrides,
  };
}

describe("stock level helpers", () => {
  it("classifies stock against the minimum level and defaults to 5", () => {
    expect(stockLevelFor(0, 5)).toBe("out_of_stock");
    expect(stockLevelFor(1, 5)).toBe("low_stock");
    expect(stockLevelFor(5, 5)).toBe("low_stock");
    expect(stockLevelFor(6, 5)).toBe("in_stock");
    expect(stockLevelFor(3, null)).toBe("low_stock");
    expect(stockLevelFor(6, null)).toBe("in_stock");
  });

  it("parses quantities, whole numbers and money safely", () => {
    expect(parseStockQuantity("")).toEqual({ ok: true, value: 0 });
    expect(parseStockQuantity("1,200")).toEqual({ ok: true, value: 1200 });
    expect(parseStockQuantity("1.5").ok).toBe(false);
    expect(parseStockQuantity("-1").ok).toBe(false);
    expect(parseStockQuantity("abc").ok).toBe(false);

    expect(parseOptionalWholeNumber("")).toEqual({ ok: true, value: null });
    expect(parseOptionalWholeNumber("12")).toEqual({ ok: true, value: 12 });
    expect(parseOptionalWholeNumber("2.5").ok).toBe(false);

    expect(parseOptionalMoney("")).toEqual({ ok: true, value: null });
    expect(parseOptionalMoney("1,250.555")).toEqual({ ok: true, value: 1250.56 });
    expect(parseOptionalMoney("-5").ok).toBe(false);
    expect(parseOptionalMoney("abc").ok).toBe(false);
  });
});

describe("stock draft conversion", () => {
  it("starts new stock items as Stock only with sane defaults", () => {
    const draft = emptyStockDraft();
    expect(draft.publishStatus).toBe("draft");
    expect(draft.stock).toBe("0");
    expect(draft.unit).toBe("pcs");
    expect(draft.lowStockThreshold).toBe("5");
  });

  it("converts a valid draft into a stock item input", () => {
    const parsed = draftToStockItemInput({
      ...emptyStockDraft(),
      name: "Cable 2.5mm",
      sku: "CBL-25",
      categoryId: "cat-1",
      stock: "1,500",
      lowStockThreshold: "10",
      costPrice: "1,000.5",
      price: "1,500",
      supplier: "Acme",
      location: "Shelf 2",
      note: "Copper",
    });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value).toMatchObject({
        name: "Cable 2.5mm",
        sku: "CBL-25",
        categoryId: "cat-1",
        publishStatus: "draft",
        stock: 1500,
        lowStockThreshold: 10,
        costPrice: 1000.5,
        price: 1500,
        supplier: "Acme",
        location: "Shelf 2",
        note: "Copper",
      });
    }
  });

  it("rejects incomplete or invalid drafts", () => {
    expect(draftToStockItemInput({ ...emptyStockDraft(), name: "x" }).ok).toBe(false);
    expect(draftToStockItemInput({ ...emptyStockDraft(), name: "Cable", stock: "abc" }).ok).toBe(
      false,
    );
    expect(
      draftToStockItemInput({ ...emptyStockDraft(), name: "Cable", costPrice: "-4" }).ok,
    ).toBe(false);
  });

  it("round-trips a saved row through the draft helpers", () => {
    const row = makeRow();
    const parsed = draftToStockItemInput(stockDraftFromRow(row));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value).toMatchObject({
        sku: row.sku,
        name: row.name,
        categoryId: row.categoryId,
        publishStatus: row.publishStatus,
        stock: row.stock,
        unit: row.unit,
        lowStockThreshold: row.lowStockThreshold,
        costPrice: row.costPrice,
        price: row.price,
        supplier: row.supplier,
        location: row.location,
        note: row.note,
      });
    }
  });
});

describe("stock filtering and summaries", () => {
  const active = makeRow({
    id: "1".repeat(24),
    name: "Active panel",
  });
  const low = makeRow({
    id: "2".repeat(24),
    sku: "BAT-100",
    name: "Battery 100Ah",
    slug: "battery-100ah",
    categoryId: "cat-b",
    categoryName: "Batteries",
    publishStatus: "draft",
    stock: 2,
    costPrice: 50,
    price: 80,
  });
  const out = makeRow({
    id: "3".repeat(24),
    sku: "INV-1K",
    name: "Inverter 1kW",
    slug: "inverter-1kw",
    categoryId: "cat-b",
    categoryName: "Batteries",
    stock: 0,
    costPrice: 200,
    price: 300,
    lowStockThreshold: 1,
  });
  const archived = makeRow({
    id: "4".repeat(24),
    sku: "OLD-1",
    name: "Old cable",
    slug: "old-cable",
    categoryId: "cat-a",
    categoryName: "Solar panels",
    publishStatus: "archived",
    stock: 50,
    costPrice: 5,
    price: 10,
  });
  const rows = [active, low, out, archived];

  it("filters by search, category, level and website status", () => {
    expect(
      filterStockRows(rows, { query: "battery", categoryId: "", level: "", publish: "" }),
    ).toHaveLength(1);
    expect(
      filterStockRows(rows, {
        query: "",
        categoryId: "cat-b",
        level: "out_of_stock",
        publish: "",
      }).map((row) => row.name),
    ).toEqual(["Inverter 1kW"]);
    expect(
      filterStockRows(rows, { query: "", categoryId: "", level: "", publish: "draft" }),
    ).toHaveLength(1);
    expect(
      filterStockRows(rows, { query: "shelf", categoryId: "", level: "", publish: "" }),
    ).toHaveLength(4);
  });

  it("summarises active, low, out, stock-only and archived stock", () => {
    expect(summarizeStock(rows)).toEqual({
      totalItems: 4,
      activeItems: 3,
      units: 12,
      costValue: 1100,
      retailValue: 1660,
      lowCount: 1,
      outCount: 1,
      draftCount: 1,
      publishedCount: 2,
      archivedCount: 1,
    });
  });

  it("builds category reports from active items only", () => {
    const report = summarizeStockByCategory(rows);
    expect(report).toHaveLength(2);
    expect(report[0]).toMatchObject({
      categoryName: "Solar panels",
      items: 1,
      units: 10,
      costValue: 1000,
      retailValue: 1500,
      lowCount: 0,
      outCount: 0,
      stockOnlyCount: 0,
    });
    expect(report[1]).toMatchObject({
      categoryName: "Batteries",
      items: 2,
      units: 2,
      costValue: 100,
      retailValue: 160,
      lowCount: 1,
      outCount: 1,
      stockOnlyCount: 1,
    });
  });
});

describe("Excel and CSV import/export", () => {
  it("round-trips exported rows through the importer", () => {
    const active = makeRow({ id: "1".repeat(24) });
    const draft = makeRow({
      id: "2".repeat(24),
      sku: "BAT-100",
      name: "Battery 100Ah",
      publishStatus: "draft",
      stock: 2,
      categoryName: "Batteries",
    });
    const matrix = stockRowsToMatrix([active, draft]);
    expect(matrix[0][0]).toBe("ID");
    expect(matrixToCsv(matrix)).toContain("Battery 100Ah");

    const parsed = parseStockMatrix(matrix);
    expect(parsed.errors).toEqual([]);
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.rows[0]).toMatchObject({
      id: active.id,
      sku: "SP-200",
      name: "Solar panel 200W",
      category: "Solar panels",
      publishStatus: "active",
      stock: 10,
      unit: "pcs",
      lowStockThreshold: 5,
      costPrice: 100,
      price: 150,
      supplier: "Supplier A",
      location: "Store A",
      note: "Top shelf",
    });
    expect(parsed.rows[1]).toMatchObject({ id: draft.id, publishStatus: "draft", stock: 2 });
  });

  it("parses tab-separated rows pasted from Excel with headers", () => {
    const tsv =
      "Name\tSKU\tCategory\tStock\tWebsite status\tSelling price\nCable\tCBL\tSolar\t25\tStock only\t1500\n";
    const parsed = parseStockMatrix(parseClipboardRows(tsv));
    expect(parsed.errors).toEqual([]);
    expect(parsed.rows[0]).toMatchObject({
      name: "Cable",
      sku: "CBL",
      category: "Solar",
      stock: 25,
      publishStatus: "draft",
      price: 1500,
    });
    expect(parsed.rows[0].id).toBeUndefined();
  });

  it("detects comma-separated pasted text and quoted values", () => {
    const csv = 'Name,SKU,Stock,Notes\n"Panel, 200W",SP200,8,"Top shelf, west"\n';
    const parsed = parseStockMatrix(parseStockPastedText(csv));
    expect(parsed.errors).toEqual([]);
    expect(parsed.rows[0]).toMatchObject({
      name: "Panel, 200W",
      sku: "SP200",
      stock: 8,
      note: "Top shelf, west",
    });
  });

  it("supports the exported template column order without a header row", () => {
    const parsed = parseStockMatrix([
      ["", "TPL-1", "Template item", "Solar", "Stock only", "4", "pcs", "2", "10", "20", "Sup", "Loc", "Note"],
    ]);
    expect(parsed.errors).toEqual([]);
    expect(parsed.rows[0]).toMatchObject({
      sku: "TPL-1",
      name: "Template item",
      category: "Solar",
      publishStatus: "draft",
      stock: 4,
      unit: "pcs",
      lowStockThreshold: 2,
      costPrice: 10,
      price: 20,
      supplier: "Sup",
      location: "Loc",
      note: "Note",
    });
  });

  it("reports invalid rows with their sheet line numbers", () => {
    const parsed = parseStockMatrix([
      ["Name", "Stock"],
      ["Valid item", "3"],
      ["X", "4"],
      ["Bad stock", "-2"],
    ]);
    expect(parsed.rows).toHaveLength(1);
    expect(parsed.errors).toHaveLength(2);
    expect(parsed.errors[0]).toContain("Line 3");
    expect(parsed.errors[1]).toContain("Line 4");
  });

  it("leaves columns missing from a sheet undefined so existing values are kept", () => {
    const parsed = parseStockMatrix([
      ["Name", "SKU", "Stock"],
      ["Cable", "CBL-1", "12"],
      ["Battery", "BAT-1", ""],
    ]);
    expect(parsed.errors).toEqual([]);
    expect(parsed.rows[0]).toMatchObject({ name: "Cable", sku: "CBL-1", stock: 12 });
    expect(parsed.rows[0].publishStatus).toBeUndefined();
    expect(parsed.rows[0].price).toBeUndefined();
    expect(parsed.rows[0].category).toBe("");
    expect(parsed.rows[1].stock).toBe(0);
  });

  it("treats a blank website status cell as keep current / default", () => {
    const parsed = parseStockMatrix([
      ["Name", "Website status"],
      ["Cable", ""],
      ["Battery", "Published"],
      ["Old item", "Archived"],
    ]);
    expect(parsed.errors).toEqual([]);
    expect(parsed.rows[0].publishStatus).toBeUndefined();
    expect(parsed.rows[1].publishStatus).toBe("active");
    expect(parsed.rows[2].publishStatus).toBe("archived");
  });

  it("rejects an empty sheet", () => {
    expect(parseStockMatrix([[""]])).toEqual({ rows: [], errors: ["The sheet is empty."] });
  });
});
