"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  ChevronDown,
  ChevronUp,
  Download,
  FileSpreadsheet,
  Globe,
  GlobeLock,
  Loader2,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { useToast } from "@/components/admin/ToastProvider";
import {
  STOCK_GRID_COLUMN_COUNT,
  StockEntryRow,
} from "@/components/admin/stock/StockEntryRow";
import {
  StockImportDialog,
  type StockImportResult,
} from "@/components/admin/stock/StockImportDialog";
import { StockSelectionDock } from "@/components/admin/stock/StockSelectionDock";
import {
  bulkStockAction,
  deleteStockItemAction,
} from "@/app/(admin)/admin/(dashboard)/stock/actions";
import {
  STOCK_LEVEL_LABELS,
  STOCK_PUBLISH_LABELS,
  emptyStockDraft,
  filterStockRows,
  formatStockMoney,
  matrixToCsv,
  stockRowsToMatrix,
  summarizeStock,
  summarizeStockByCategory,
  type StockCategoryOption,
  type StockDraftValues,
  type StockLevel,
  type StockPublishStatus,
  type StockRow,
} from "@/lib/admin/stock";

type SummaryCard = {
  label: string;
  value: string;
  hint: string;
  tone?: "warning" | "danger";
};

const selectClass =
  "h-9 rounded-[6px] border border-admin-line bg-white px-2 text-[12px] text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15";

const secondaryButtonClass =
  "inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-admin-line bg-white px-3 text-[13px] font-medium text-ink transition-colors hover:bg-tile disabled:opacity-60";

const bulkButtonClass =
  "inline-flex h-8 items-center gap-1 rounded-[5px] border border-admin-line bg-white px-2.5 text-[12px] font-medium text-ink transition-colors hover:bg-tile disabled:opacity-50";

const thClass =
  "border-b border-r border-admin-line bg-tile px-2 py-2 font-semibold last:border-r-0";

function tempRowId() {
  return `new-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function dateStamp() {
  return new Date().toISOString().slice(0, 10);
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function StockRegister({
  initialRows,
  categories,
  currencySymbol,
}: {
  initialRows: StockRow[];
  categories: StockCategoryOption[];
  currencySymbol: string;
}) {
  const { toast } = useToast();
  const [rows, setRows] = useState<StockRow[]>(initialRows);
  const [newRows, setNewRows] = useState<Array<{ tempId: string; draft: StockDraftValues }>>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | StockPublishStatus>("");
  const [levelFilter, setLevelFilter] = useState<"" | StockLevel>("");
  const [syncVersion, setSyncVersion] = useState(0);
  const [importOpen, setImportOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<StockRow | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkPending, setBulkPending] = useState(false);
  const [exportingXlsx, setExportingXlsx] = useState(false);
  const [reportOpen, setReportOpen] = useState(true);
  const selectAllRef = useRef<HTMLInputElement>(null);

  const filteredRows = useMemo(
    () =>
      filterStockRows(rows, {
        query,
        categoryId: categoryFilter,
        level: levelFilter,
        publish: statusFilter,
      }),
    [rows, query, categoryFilter, levelFilter, statusFilter],
  );
  const summary = useMemo(() => summarizeStock(rows), [rows]);
  const categoryReport = useMemo(() => summarizeStockByCategory(rows), [rows]);
  const categoryOptions = useMemo(() => {
    const map = new Map(categories.map((category) => [category.id, category]));
    for (const row of rows) {
      if (row.categoryId && !map.has(row.categoryId)) {
        map.set(row.categoryId, {
          id: row.categoryId,
          name: row.categoryName || "Uncategorised",
          parentName: null,
        });
      }
    }
    return Array.from(map.values()).sort(
      (a, b) =>
        (a.parentName ?? "").localeCompare(b.parentName ?? "") || a.name.localeCompare(b.name),
    );
  }, [categories, rows]);

  const filteredIds = useMemo(() => filteredRows.map((row) => row.id), [filteredRows]);
  const selectedVisibleCount = useMemo(
    () => filteredIds.reduce((count, id) => count + (selected.has(id) ? 1 : 0), 0),
    [filteredIds, selected],
  );
  const allVisibleSelected = filteredIds.length > 0 && selectedVisibleCount === filteredIds.length;
  const selectedRows = useMemo(
    () => rows.filter((row) => selected.has(row.id)),
    [rows, selected],
  );
  const hasFilters = Boolean(query.trim() || categoryFilter || statusFilter || levelFilter);

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = selectedVisibleCount > 0 && !allVisibleSelected;
    }
  }, [selectedVisibleCount, allVisibleSelected]);

  const summaryCards: SummaryCard[] = [
    {
      label: "All items",
      value: summary.totalItems.toLocaleString("en-US"),
      hint: `${summary.publishedCount} published · ${summary.draftCount} stock only · ${summary.archivedCount} archived`,
    },
    {
      label: "Units in stock",
      value: summary.units.toLocaleString("en-US"),
      hint: "Excludes archived items",
    },
    {
      label: "Stock value (cost)",
      value: formatStockMoney(summary.costValue, currencySymbol),
      hint: "Units × cost price",
    },
    {
      label: "Retail value",
      value: formatStockMoney(summary.retailValue, currencySymbol),
      hint: "Units × selling price",
    },
    {
      label: "Low stock",
      value: summary.lowCount.toLocaleString("en-US"),
      hint: "At or below minimum level",
      tone: summary.lowCount > 0 ? "warning" : undefined,
    },
    {
      label: "Out of stock",
      value: summary.outCount.toLocaleString("en-US"),
      hint: "Active items at zero",
      tone: summary.outCount > 0 ? "danger" : undefined,
    },
    {
      label: "Stock only",
      value: summary.draftCount.toLocaleString("en-US"),
      hint: "Hidden from the website",
    },
    {
      label: "Published",
      value: summary.publishedCount.toLocaleString("en-US"),
      hint: "Visible on the website",
    },
  ];

  function clearFilters() {
    setQuery("");
    setCategoryFilter("");
    setStatusFilter("");
    setLevelFilter("");
  }

  function toggleAllVisible() {
    setSelected((current) => {
      const next = new Set(current);
      if (allVisibleSelected) {
        for (const id of filteredIds) next.delete(id);
      } else {
        for (const id of filteredIds) next.add(id);
      }
      return next;
    });
  }

  function toggleRow(id: string, checked: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function addNewRow() {
    setNewRows((current) => [{ tempId: tempRowId(), draft: emptyStockDraft() }, ...current]);
  }

  function cancelNewRow(tempId: string) {
    setNewRows((current) => current.filter((entry) => entry.tempId !== tempId));
  }

  function handleCreated(tempId: string, saved: StockRow) {
    setNewRows((current) => current.filter((entry) => entry.tempId !== tempId));
    setRows((current) => [saved, ...current]);
    if (saved.publishStatus === "active") {
      toast(`${saved.name} added and published to the website.`, "success");
    } else if (saved.publishStatus === "archived") {
      toast(`${saved.name} added to stock (archived).`, "success");
    } else {
      toast(`${saved.name} added as Stock only — hidden from the website.`, "success");
    }
  }

  function handleSaved(saved: StockRow) {
    setRows((current) => current.map((row) => (row.id === saved.id ? saved : row)));
  }

  async function performDelete(target: StockRow) {
    const result = await deleteStockItemAction({ id: target.id });
    if (!result.ok) {
      toast(result.error, "error");
      return;
    }
    setRows((current) => current.filter((row) => row.id !== target.id));
    setSelected((current) => {
      const next = new Set(current);
      next.delete(target.id);
      return next;
    });
    toast(`Deleted ${target.name}.`, "success");
  }

  async function runBulkStatus(action: "publish" | "draft" | "archive") {
    const ids = Array.from(selected);
    if (!ids.length || bulkPending) return;
    setBulkPending(true);
    const result = await bulkStockAction({ ids, action });
    setBulkPending(false);
    if (!result.ok) {
      toast(result.error, "error");
      return;
    }
    const updated = new Map(result.data.rows.map((row) => [row.id, row]));
    setRows((current) => current.map((row) => updated.get(row.id) ?? row));
    setSelected(new Set());
    setSyncVersion((value) => value + 1);
    const count = result.data.rows.length;
    const message =
      action === "publish"
        ? `Published ${count} item${count === 1 ? "" : "s"} to the website.`
        : action === "archive"
          ? `Archived ${count} item${count === 1 ? "" : "s"}.`
          : `Moved ${count} item${count === 1 ? "" : "s"} to Stock only (hidden from the website).`;
    toast(message, "success");
  }

  async function performBulkDelete() {
    const ids = Array.from(selected);
    if (!ids.length || bulkPending) return;
    setBulkPending(true);
    const result = await bulkStockAction({ ids, action: "delete" });
    setBulkPending(false);
    if (!result.ok) {
      toast(result.error, "error");
      return;
    }
    const idSet = new Set(ids);
    setRows((current) => current.filter((row) => !idSet.has(row.id)));
    setSelected(new Set());
    toast(`Deleted ${result.data.deleted} item${result.data.deleted === 1 ? "" : "s"}.`, "success");
  }

  function handleImported(data: StockImportResult) {
    if (data.rows.length) {
      const incoming = new Map(data.rows.map((row) => [row.id, row]));
      setRows((current) => {
        const existingIds = new Set(current.map((row) => row.id));
        const updated = current.map((row) => incoming.get(row.id) ?? row);
        const added = data.rows.filter((row) => !existingIds.has(row.id));
        return [...added, ...updated];
      });
      setSyncVersion((value) => value + 1);
    }
    const parts: string[] = [];
    if (data.created) parts.push(`${data.created} added`);
    if (data.updated) parts.push(`${data.updated} updated`);
    if (parts.length) toast(`Stock imported: ${parts.join(", ")}.`, "success");
    if (data.errors.length) {
      toast(
        `${data.errors.length} row${data.errors.length === 1 ? "" : "s"} could not be imported. Check the import window for details.`,
        "error",
      );
    }
  }

  function handleExportCsv() {
    const csv = `\ufeff${matrixToCsv(stockRowsToMatrix(filteredRows))}`;
    downloadBlob(
      new Blob([csv], { type: "text/csv;charset=utf-8;" }),
      `stock-register-${dateStamp()}.csv`,
    );
    toast(
      `Exported ${filteredRows.length} item${filteredRows.length === 1 ? "" : "s"} to CSV.`,
      "success",
    );
  }

  async function handleExportXlsx() {
    if (exportingXlsx) return;
    setExportingXlsx(true);
    try {
      const XLSX = await import("xlsx");
      const matrix = stockRowsToMatrix(filteredRows);
      const sheet = XLSX.utils.aoa_to_sheet(matrix);
      sheet["!cols"] = [
        { wch: 26 },
        { wch: 14 },
        { wch: 34 },
        { wch: 22 },
        { wch: 16 },
        { wch: 9 },
        { wch: 8 },
        { wch: 10 },
        { wch: 12 },
        { wch: 13 },
        { wch: 18 },
        { wch: 16 },
        { wch: 28 },
      ];
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, sheet, "Stock");
      XLSX.writeFile(workbook, `stock-register-${dateStamp()}.xlsx`);
      toast(
        `Exported ${filteredRows.length} item${filteredRows.length === 1 ? "" : "s"} to Excel.`,
        "success",
      );
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not export the Excel file.", "error");
    } finally {
      setExportingXlsx(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {summaryCards.map((card) => (
          <div key={card.label} className="rounded-[8px] border border-admin-line bg-white p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-admin-muted">
              {card.label}
            </p>
            <p
              className={`mt-1.5 text-[20px] font-semibold leading-tight tabular-nums ${
                card.tone === "danger"
                  ? "text-danger"
                  : card.tone === "warning"
                    ? "text-warning"
                    : "text-ink"
              }`}
            >
              {card.value}
            </p>
            <p className="mt-1 text-[11px] text-admin-muted">{card.hint}</p>
          </div>
        ))}
      </div>

      <section className="overflow-hidden rounded-[8px] border border-admin-line bg-white">
        <div className="flex flex-wrap items-center gap-2 border-b border-admin-line p-3">
          <button
            type="button"
            onClick={addNewRow}
            className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-brand px-3.5 text-[13px] font-medium text-white transition-colors hover:bg-brand-deep"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add item
          </button>
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className={secondaryButtonClass}
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            Import / paste
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!filteredRows.length}
            className={secondaryButtonClass}
            title="Export the items currently shown to CSV"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => void handleExportXlsx()}
            disabled={!filteredRows.length || exportingXlsx}
            className={secondaryButtonClass}
            title="Export the items currently shown to an Excel workbook"
          >
            {exportingXlsx ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            )}
            Export Excel
          </button>
          <p className="ml-auto hidden text-[11px] text-admin-muted xl:block">
            Inline edits save automatically when you leave a cell.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-admin-line bg-tile/40 p-3">
          <div className="relative min-w-[220px] max-w-[320px] flex-1">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-admin-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search name, SKU, supplier, location…"
              aria-label="Search stock items"
              className="h-9 w-full rounded-[6px] border border-admin-line bg-white pl-8 pr-2 text-[12px] text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
            aria-label="Filter by category"
            className={selectClass}
          >
            <option value="">All categories</option>
            {categoryOptions.map((category) => (
              <option key={category.id} value={category.id}>
                {category.parentName ? `${category.parentName} / ${category.name}` : category.name}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as "" | StockPublishStatus)}
            aria-label="Filter by website status"
            className={selectClass}
          >
            <option value="">All website statuses</option>
            <option value="draft">{STOCK_PUBLISH_LABELS.draft}</option>
            <option value="active">{STOCK_PUBLISH_LABELS.active}</option>
            <option value="archived">{STOCK_PUBLISH_LABELS.archived}</option>
          </select>
          <select
            value={levelFilter}
            onChange={(event) => setLevelFilter(event.target.value as "" | StockLevel)}
            aria-label="Filter by stock level"
            className={selectClass}
          >
            <option value="">All stock levels</option>
            <option value="in_stock">{STOCK_LEVEL_LABELS.in_stock}</option>
            <option value="low_stock">{STOCK_LEVEL_LABELS.low_stock}</option>
            <option value="out_of_stock">{STOCK_LEVEL_LABELS.out_of_stock}</option>
          </select>
          {hasFilters ? (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex h-9 items-center gap-1 rounded-[6px] px-2 text-[12px] font-medium text-brand-deep hover:bg-brand-pale"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Clear filters
            </button>
          ) : null}
          <p className="ml-auto text-[12px] text-admin-muted">
            Showing {filteredRows.length.toLocaleString("en-US")} of{" "}
            {rows.length.toLocaleString("en-US")} item{rows.length === 1 ? "" : "s"}
          </p>
        </div>

        {selected.size > 0 ? (
          <div className="flex flex-wrap items-center gap-2 border-b border-admin-line bg-brand-pale px-3 py-2">
            <span className="text-[12px] font-medium text-ink">
              {selected.size} selected
            </span>
            {selectedRows.some((row) => row.publishStatus !== "active") ? (
              <button
                type="button"
                onClick={() => void runBulkStatus("publish")}
                disabled={bulkPending}
                className={bulkButtonClass}
              >
                <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                Publish
              </button>
            ) : null}
            {selectedRows.some((row) => row.publishStatus !== "draft") ? (
              <button
                type="button"
                onClick={() => void runBulkStatus("draft")}
                disabled={bulkPending}
                className={bulkButtonClass}
              >
                <GlobeLock className="h-3.5 w-3.5" aria-hidden="true" />
                Stock only
              </button>
            ) : null}
            {selectedRows.some((row) => row.publishStatus !== "archived") ? (
              <button
                type="button"
                onClick={() => void runBulkStatus("archive")}
                disabled={bulkPending}
                className={bulkButtonClass}
              >
                <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                Archive
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setBulkDeleteOpen(true)}
              disabled={bulkPending}
              className={`${bulkButtonClass} border-danger/30 text-danger hover:bg-danger-pale`}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Delete
            </button>
            {bulkPending ? (
              <span className="inline-flex items-center gap-1 text-[11px] text-admin-muted">
                <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                Working…
              </span>
            ) : null}
            <button
              type="button"
              onClick={() => setSelected(new Set())}
              className="ml-auto text-[12px] font-medium text-brand-deep underline-offset-2 hover:underline"
            >
              Clear selection
            </button>
          </div>
        ) : null}

        <div className="max-h-[72vh] overflow-auto">
          <table className="w-full min-w-[1970px] table-fixed border-collapse text-left text-[12px]">
            <colgroup>
              <col className="w-[34px]" />
              <col className="w-[44px]" />
              <col className="w-[110px]" />
              <col className="w-[210px]" />
              <col className="w-[170px]" />
              <col className="w-[128px]" />
              <col className="w-[110px]" />
              <col className="w-[78px]" />
              <col className="w-[68px]" />
              <col className="w-[70px]" />
              <col className="w-[108px]" />
              <col className="w-[108px]" />
              <col className="w-[140px]" />
              <col className="w-[130px]" />
              <col className="w-[200px]" />
              <col className="w-[115px]" />
              <col className="w-[142px]" />
            </colgroup>
            <thead className="sticky top-0 z-20 text-[11px] uppercase tracking-[0.04em] text-admin-muted">
              <tr>
                <th scope="col" className={`${thClass} px-1.5 text-center`}>
                  <input
                    ref={selectAllRef}
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleAllVisible}
                    disabled={!filteredIds.length}
                    aria-label="Select all visible stock items"
                    className="h-3.5 w-3.5 accent-brand"
                  />
                </th>
                <th scope="col" className={`${thClass} text-center`}>
                  #
                </th>
                <th scope="col" className={thClass}>
                  SKU
                </th>
                <th scope="col" className={thClass}>
                  Item name
                </th>
                <th scope="col" className={thClass}>
                  Category
                </th>
                <th scope="col" className={thClass}>
                  Website status
                </th>
                <th scope="col" className={thClass}>
                  Stock level
                </th>
                <th scope="col" className={`${thClass} text-right`}>
                  Stock
                </th>
                <th scope="col" className={thClass}>
                  Unit
                </th>
                <th scope="col" className={`${thClass} text-right`} title="Minimum stock level">
                  Min
                </th>
                <th scope="col" className={`${thClass} text-right`} title="Cost price">
                  Cost
                </th>
                <th scope="col" className={`${thClass} text-right`} title="Selling price">
                  Selling
                </th>
                <th scope="col" className={thClass}>
                  Supplier
                </th>
                <th scope="col" className={thClass}>
                  Location
                </th>
                <th scope="col" className={thClass}>
                  Stock notes
                </th>
                <th scope="col" className={thClass}>
                  Updated
                </th>
                <th scope="col" className={thClass}>
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {newRows.map((entry) => (
                <StockEntryRow
                  key={entry.tempId}
                  tempId={entry.tempId}
                  initialDraft={entry.draft}
                  categories={categoryOptions}
                  currencySymbol={currencySymbol}
                  onCreated={handleCreated}
                  onCancelNew={cancelNewRow}
                />
              ))}
              {filteredRows.map((row, index) => (
                <StockEntryRow
                  key={`${row.id}:${syncVersion}`}
                  row={row}
                  categories={categoryOptions}
                  currencySymbol={currencySymbol}
                  displayIndex={index + 1}
                  selected={selected.has(row.id)}
                  onSelect={(checked) => toggleRow(row.id, checked)}
                  onSaved={handleSaved}
                  onDelete={setDeleteTarget}
                />
              ))}
              {filteredRows.length === 0 && newRows.length === 0 ? (
                <tr>
                  <td colSpan={STOCK_GRID_COLUMN_COUNT} className="px-4 py-12 text-center">
                    {rows.length === 0 ? (
                      <>
                        <p className="text-[14px] font-medium text-ink">No stock items yet</p>
                        <p className="mx-auto mt-1 max-w-md text-[12px] text-admin-muted">
                          Add your first item or paste a list from Excel. New items start as Stock
                          only and stay hidden from the website until you publish them.
                        </p>
                        <button
                          type="button"
                          onClick={addNewRow}
                          className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-brand px-3.5 text-[13px] font-medium text-white hover:bg-brand-deep"
                        >
                          <Plus className="h-4 w-4" aria-hidden="true" />
                          Add item
                        </button>
                      </>
                    ) : (
                      <>
                        <p className="text-[14px] font-medium text-ink">
                          No items match these filters
                        </p>
                        <p className="mt-1 text-[12px] text-admin-muted">
                          Clear the search or filters to see the rest of your stock.
                        </p>
                        <button
                          type="button"
                          onClick={clearFilters}
                          className="mt-3 inline-flex h-9 items-center rounded-[6px] border border-admin-line bg-white px-3.5 text-[13px] font-medium text-ink hover:bg-tile"
                        >
                          Clear filters
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <div className="border-t border-admin-line px-3 py-2 text-[11px] leading-5 text-admin-muted">
          Type directly into any cell — each change saves when you leave the cell or press Enter.
          <span className="mx-1.5 text-admin-line">•</span>
          <span className="font-medium text-ink">Stock only</span> items are tracked here but hidden
          from the website;{" "}
          <span className="font-medium text-ink">Published</span> items appear in the storefront.
        </div>
      </section>

      <section className="overflow-hidden rounded-[8px] border border-admin-line bg-white">
        <button
          type="button"
          onClick={() => setReportOpen((value) => !value)}
          aria-expanded={reportOpen}
          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
        >
          <span>
            <span className="block text-[14px] font-semibold text-ink">
              Stock report by category
            </span>
            <span className="mt-0.5 block text-[12px] text-admin-muted">
              Units, cost value, retail value and stock alerts across active items — including
              stock-only items.
            </span>
          </span>
          {reportOpen ? (
            <ChevronUp className="h-4 w-4 shrink-0 text-admin-muted" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0 text-admin-muted" aria-hidden="true" />
          )}
        </button>
        {reportOpen ? (
          <div className="overflow-x-auto border-t border-admin-line">
            <table className="w-full min-w-[760px] border-collapse text-left text-[12px]">
              <thead className="bg-tile text-[11px] uppercase tracking-[0.04em] text-admin-muted">
                <tr>
                  <th scope="col" className="px-4 py-2 font-semibold">
                    Category
                  </th>
                  <th scope="col" className="px-4 py-2 text-right font-semibold">
                    Items
                  </th>
                  <th scope="col" className="px-4 py-2 text-right font-semibold">
                    Units
                  </th>
                  <th scope="col" className="px-4 py-2 text-right font-semibold">
                    Cost value
                  </th>
                  <th scope="col" className="px-4 py-2 text-right font-semibold">
                    Retail value
                  </th>
                  <th scope="col" className="px-4 py-2 text-right font-semibold">
                    Low
                  </th>
                  <th scope="col" className="px-4 py-2 text-right font-semibold">
                    Out
                  </th>
                  <th scope="col" className="px-4 py-2 text-right font-semibold">
                    Stock only
                  </th>
                </tr>
              </thead>
              <tbody>
                {categoryReport.length ? (
                  categoryReport.map((entry) => (
                    <tr key={entry.categoryId} className="border-t border-admin-line">
                      <td className="px-4 py-2 font-medium text-ink">{entry.categoryName}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{entry.items}</td>
                      <td className="px-4 py-2 text-right tabular-nums">
                        {entry.units.toLocaleString("en-US")}
                      </td>
                      <td className="px-4 py-2 text-right tabular-nums">
                        {formatStockMoney(entry.costValue, currencySymbol)}
                      </td>
                      <td className="px-4 py-2 text-right tabular-nums">
                        {formatStockMoney(entry.retailValue, currencySymbol)}
                      </td>
                      <td
                        className={`px-4 py-2 text-right tabular-nums ${
                          entry.lowCount ? "font-medium text-warning" : ""
                        }`}
                      >
                        {entry.lowCount}
                      </td>
                      <td
                        className={`px-4 py-2 text-right tabular-nums ${
                          entry.outCount ? "font-medium text-danger" : ""
                        }`}
                      >
                        {entry.outCount}
                      </td>
                      <td className="px-4 py-2 text-right tabular-nums">
                        {entry.stockOnlyCount}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={8} className="px-4 py-6 text-center text-admin-muted">
                      No active stock yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>

      {importOpen ? (
        <StockImportDialog open onOpenChange={setImportOpen} onImported={handleImported} />
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(next) => {
          if (!next) setDeleteTarget(null);
        }}
        title={`Delete ${deleteTarget?.name ?? "stock item"}?`}
        description="This permanently removes the item from the stock register, the catalogue and its stock history. This cannot be undone — archive it instead if you may need it later."
        confirmLabel="Delete permanently"
        onConfirm={() => {
          if (deleteTarget) void performDelete(deleteTarget);
        }}
      />

      <ConfirmDialog
        open={bulkDeleteOpen}
        onOpenChange={(next) => {
          if (!next) setBulkDeleteOpen(false);
        }}
        title={`Delete ${selected.size} stock item${selected.size === 1 ? "" : "s"}?`}
        description="This permanently removes the selected items and their stock history. This cannot be undone — archive them instead if you may need them later."
        confirmLabel="Delete permanently"
        onConfirm={() => void performBulkDelete()}
        pending={bulkPending}
      />

      <StockSelectionDock
        selectedRows={selectedRows}
        selectedCount={selected.size}
        pending={bulkPending}
        onPublish={() => void runBulkStatus("publish")}
        onDraft={() => void runBulkStatus("draft")}
        onArchive={() => void runBulkStatus("archive")}
        onDelete={() => setBulkDeleteOpen(true)}
        onClear={() => setSelected(new Set())}
      />
    </div>
  );
}
