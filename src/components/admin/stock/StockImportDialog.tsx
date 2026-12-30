"use client";

import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { AlertCircle, CheckCircle2, FileSpreadsheet, Loader2, Upload, X } from "lucide-react";
import { importStockItemsAction } from "@/app/(admin)/admin/(dashboard)/stock/actions";
import {
  STOCK_PUBLISH_LABELS,
  parseStockMatrix,
  parseStockPastedText,
  type StockImportRow,
  type StockRow,
} from "@/lib/admin/stock";

export type StockImportResult = {
  created: number;
  updated: number;
  rows: StockRow[];
  errors: string[];
};

export function StockImportDialog({
  open,
  onOpenChange,
  onImported,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImported: (result: StockImportResult) => void;
}) {
  const [pasteText, setPasteText] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [parsed, setParsed] = useState<{ rows: StockImportRow[]; errors: string[] } | null>(null);
  const [parseError, setParseError] = useState("");
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [serverError, setServerError] = useState("");
  const [result, setResult] = useState<StockImportResult | null>(null);

  function applyMatrix(matrix: unknown[][], source: string | null) {
    const next = parseStockMatrix(matrix);
    setResult(null);
    setServerError("");
    setFileName(source);
    if (!next.rows.length) {
      setParsed(null);
      setParseError(next.errors.slice(0, 6).join(" ") || "No valid rows were found in the sheet.");
      return;
    }
    setParseError("");
    setParsed(next);
  }

  function handlePreviewPaste() {
    if (!pasteText.trim()) {
      setParsed(null);
      setParseError("Paste rows copied from Excel or a CSV file first.");
      return;
    }
    applyMatrix(parseStockPastedText(pasteText), null);
  }

  async function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setParsing(true);
    setParsed(null);
    setParseError("");
    setServerError("");
    setResult(null);
    try {
      let matrix: unknown[][];
      if (/\.(xlsx|xlsm|xls)$/i.test(file.name)) {
        const XLSX = await import("xlsx");
        const buffer = await file.arrayBuffer();
        const workbook = XLSX.read(buffer, { type: "array" });
        const sheetName = workbook.SheetNames[0];
        if (!sheetName) throw new Error("The workbook does not contain any sheets.");
        matrix = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], {
          header: 1,
          raw: true,
          defval: "",
        }) as unknown[][];
      } else {
        matrix = parseStockPastedText(await file.text());
      }
      applyMatrix(matrix, file.name);
    } catch (error) {
      setFileName(file.name);
      setParsed(null);
      setParseError(error instanceof Error ? error.message : "Could not read the file.");
    } finally {
      setParsing(false);
    }
  }

  async function handleImport() {
    if (!parsed || !parsed.rows.length || importing) return;
    setImporting(true);
    setServerError("");
    try {
      const response = await importStockItemsAction({ rows: parsed.rows });
      if (!response.ok) {
        setServerError(response.error);
        return;
      }
      const data = response.data;
      setResult(data);
      onImported(data);
      if (data.errors.length === 0) {
        onOpenChange(false);
      } else {
        setParsed(null);
        setPasteText("");
      }
    } catch (error) {
      setServerError(error instanceof Error ? error.message : "Import failed. Try again.");
    } finally {
      setImporting(false);
    }
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!importing) onOpenChange(next);
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[100] bg-navy-deep/45" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[101] max-h-[92vh] w-[min(760px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[8px] border border-admin-line bg-white p-5 shadow-[0_24px_60px_rgba(16,24,40,0.2)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="text-[17px] font-semibold text-ink">
                Import stock from Excel or CSV
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-[12px] leading-5 text-admin-muted">
                Upload an .xlsx, .csv or .tsv file, or paste cells copied from Excel. A header row is
                detected automatically. Rows with an existing ID or SKU update those items (columns
                you leave out keep their current values); new rows are added as Stock only unless a
                website status column is present.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[5px] text-admin-muted hover:bg-tile hover:text-ink"
                aria-label="Close import dialog"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>

          <div className="mt-4 space-y-4">
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-[6px] border border-dashed border-admin-line bg-tile/50 px-4 py-4 text-[13px] font-medium text-ink transition-colors hover:border-brand/40 hover:bg-brand-pale/40">
              {parsing ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
              )}
              {parsing
                ? "Reading file…"
                : fileName
                  ? `Loaded ${fileName} — choose another file`
                  : "Choose Excel, CSV or TSV file"}
              <input
                type="file"
                accept=".xlsx,.xls,.xlsm,.csv,.tsv,.txt"
                onChange={(event) => void handleFile(event)}
                className="sr-only"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-[12px] font-medium text-ink">
                Or paste cells from Excel
              </span>
              <textarea
                value={pasteText}
                onChange={(event) => {
                  setPasteText(event.target.value);
                  setParsed(null);
                  setParseError("");
                  setResult(null);
                }}
                rows={5}
                placeholder={"Name\tSKU\tCategory\tStock\tSelling price\nSolar panel 200W\tSP-200\tSolar panels\t12\t150000"}
                className="w-full rounded-[6px] border border-admin-line bg-white px-3 py-2 font-mono text-[12px] text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
              />
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handlePreviewPaste}
                className="inline-flex h-8 items-center rounded-[5px] border border-admin-line bg-white px-3 text-[12px] font-medium text-ink hover:bg-tile"
              >
                Preview pasted rows
              </button>
              <span className="text-[11px] leading-4 text-admin-muted">
                Optional headers: ID, SKU, Name, Category, Website status, Stock, Unit, Min level,
                Cost price, Selling price, Supplier, Location, Notes.
              </span>
            </div>

            {parseError ? (
              <p
                className="rounded-[6px] border border-danger/20 bg-danger-pale px-3 py-2 text-[12px] text-danger"
                role="alert"
              >
                {parseError}
              </p>
            ) : null}

            {parsed ? (
              <div className="rounded-[6px] border border-admin-line">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-admin-line bg-tile px-3 py-2">
                  <p className="text-[12px] font-medium text-ink">
                    {parsed.rows.length} row{parsed.rows.length === 1 ? "" : "s"} ready to import
                  </p>
                  <p className="text-[11px] text-admin-muted">
                    {parsed.errors.length
                      ? `${parsed.errors.length} row${parsed.errors.length === 1 ? "" : "s"} skipped`
                      : "All rows valid"}
                  </p>
                </div>
                {parsed.errors.length ? (
                  <ul className="max-h-24 space-y-1 overflow-y-auto border-b border-admin-line bg-danger-pale/50 px-3 py-2 text-[11px] text-danger">
                    {parsed.errors.slice(0, 20).map((message, index) => (
                      <li key={index}>{message}</li>
                    ))}
                    {parsed.errors.length > 20 ? (
                      <li>…and {parsed.errors.length - 20} more.</li>
                    ) : null}
                  </ul>
                ) : null}
                <div className="max-h-52 overflow-auto">
                  <table className="w-full text-left text-[11px]">
                    <thead className="sticky top-0 bg-white text-admin-muted">
                      <tr className="border-b border-admin-line">
                        <th className="px-2 py-1.5 font-semibold">Name</th>
                        <th className="px-2 py-1.5 font-semibold">SKU</th>
                        <th className="px-2 py-1.5 font-semibold">Category</th>
                        <th className="px-2 py-1.5 font-semibold">Website</th>
                        <th className="px-2 py-1.5 text-right font-semibold">Stock</th>
                        <th className="px-2 py-1.5 text-right font-semibold">Price</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parsed.rows.slice(0, 8).map((row, index) => (
                        <tr key={index} className="border-b border-admin-line last:border-b-0">
                          <td className="px-2 py-1.5 text-ink">{row.name}</td>
                          <td className="px-2 py-1.5 text-admin-muted">{row.sku || "—"}</td>
                          <td className="px-2 py-1.5 text-admin-muted">
                            {row.category || (row.id ? "Keep current" : "Uncategorised")}
                          </td>
                          <td className="px-2 py-1.5 text-admin-muted">
                            {row.publishStatus
                              ? STOCK_PUBLISH_LABELS[row.publishStatus]
                              : row.id
                                ? "Keep current"
                                : STOCK_PUBLISH_LABELS.draft}
                          </td>
                          <td className="px-2 py-1.5 text-right tabular-nums">
                            {row.stock === undefined ? "Keep" : row.stock}
                          </td>
                          <td className="px-2 py-1.5 text-right tabular-nums">
                            {row.price === undefined
                              ? "Keep"
                              : row.price === null
                                ? "On request"
                                : row.price}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {parsed.rows.length > 8 ? (
                    <p className="px-2 py-1.5 text-[11px] text-admin-muted">
                      Showing the first 8 of {parsed.rows.length} rows.
                    </p>
                  ) : null}
                </div>
              </div>
            ) : null}

            {result ? (
              <div
                className={`rounded-[6px] border px-3 py-2.5 text-[12px] ${
                  result.errors.length
                    ? "border-warning/30 bg-warning-pale text-warning"
                    : "border-success/30 bg-success-pale text-success"
                }`}
                role="status"
              >
                <p className="flex items-center gap-1.5 font-medium">
                  {result.errors.length ? (
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                  Imported {result.created} new item{result.created === 1 ? "" : "s"} and updated{" "}
                  {result.updated} item{result.updated === 1 ? "" : "s"}.
                </p>
                {result.errors.length ? (
                  <>
                    <p className="mt-1">
                      {result.errors.length} row{result.errors.length === 1 ? "" : "s"} could not be
                      imported:
                    </p>
                    <ul className="mt-1 max-h-28 space-y-1 overflow-y-auto text-[11px]">
                      {result.errors.slice(0, 20).map((message, index) => (
                        <li key={index}>{message}</li>
                      ))}
                      {result.errors.length > 20 ? (
                        <li>…and {result.errors.length - 20} more.</li>
                      ) : null}
                    </ul>
                  </>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-admin-line pt-4">
            {serverError ? (
              <p className="mr-auto text-[12px] text-danger" role="alert">
                {serverError}
              </p>
            ) : null}
            <Dialog.Close asChild>
              <button
                type="button"
                disabled={importing}
                className="inline-flex h-9 items-center rounded-[6px] border border-admin-line bg-white px-3.5 text-[13px] font-medium text-ink hover:bg-tile disabled:opacity-60"
              >
                Close
              </button>
            </Dialog.Close>
            <button
              type="button"
              onClick={() => void handleImport()}
              disabled={!parsed || importing || parsed.rows.length === 0}
              className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-brand px-4 text-[13px] font-medium text-white hover:bg-brand-deep disabled:opacity-60"
            >
              {importing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {parsed
                ? `Import ${parsed.rows.length} row${parsed.rows.length === 1 ? "" : "s"}`
                : "Import rows"}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
