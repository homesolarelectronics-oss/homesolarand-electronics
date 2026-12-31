"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  Check,
  Globe,
  GlobeLock,
  Loader2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { StatusBadge, statusToneFor } from "@/components/admin/StatusBadge";
import {
  createStockItemAction,
  updateStockItemAction,
} from "@/app/(admin)/admin/(dashboard)/stock/actions";
import {
  STOCK_LEVEL_LABELS,
  STOCK_PUBLISH_LABELS,
  draftToStockItemInput,
  emptyStockDraft,
  formatStockDateTime,
  parseOptionalWholeNumber,
  parseStockQuantity,
  stockDraftFromRow,
  stockLevelFor,
  type StockCategoryOption,
  type StockDraftValues,
  type StockItemInput,
  type StockPublishStatus,
  type StockRow,
} from "@/lib/admin/stock";
import { SPRING_LAYOUT } from "@/lib/motion";

export const STOCK_GRID_COLUMN_COUNT = 17;

type SaveState = "idle" | "saving" | "saved" | "error";

function serializeRow(row: StockRow) {
  const parsed = draftToStockItemInput(stockDraftFromRow(row));
  return parsed.ok ? JSON.stringify(parsed.value) : "";
}

function inputClassName(invalid: boolean) {
  return `h-8 w-full rounded-[3px] border bg-transparent px-1.5 text-[12px] text-ink outline-none transition-colors hover:border-admin-line focus:border-brand focus:bg-white focus:ring-2 focus:ring-brand/15 ${
    invalid ? "border-danger" : "border-transparent"
  }`;
}

const iconButtonClass =
  "inline-flex h-7 w-7 items-center justify-center rounded-[4px] border border-admin-line bg-white text-admin-muted transition-colors hover:border-brand/40 hover:text-ink disabled:opacity-50";

const STATUS_TEXT_CLASS: Record<StockPublishStatus, string> = {
  active: "text-success",
  draft: "text-warning",
  archived: "text-admin-muted",
};

export type StockEntryRowProps = {
  row?: StockRow;
  tempId?: string;
  initialDraft?: StockDraftValues;
  categories: StockCategoryOption[];
  currencySymbol: string;
  displayIndex?: number;
  selected?: boolean;
  onSelect?: (checked: boolean) => void;
  onSaved?: (row: StockRow) => void;
  onCreated?: (tempId: string, row: StockRow) => void;
  onCancelNew?: (tempId: string) => void;
  onDelete?: (row: StockRow) => void;
};

export function StockEntryRow({
  row,
  tempId,
  initialDraft,
  categories,
  currencySymbol,
  displayIndex,
  selected,
  onSelect,
  onSaved,
  onCreated,
  onCancelNew,
  onDelete,
}: StockEntryRowProps) {
  const isNew = !row;
  const [draft, setDraft] = useState<StockDraftValues>(() =>
    row ? stockDraftFromRow(row) : initialDraft ?? emptyStockDraft(),
  );
  const draftRef = useRef(draft);
  const baselineRef = useRef(row ? serializeRow(row) : "");
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const saveSeqRef = useRef(0);
  const inFlightRef = useRef(0);
  const chainRef = useRef<Promise<void>>(Promise.resolve());
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
    };
  }, []);

  function updateField<K extends keyof StockDraftValues>(key: K, value: StockDraftValues[K]) {
    const next = { ...draftRef.current, [key]: value };
    draftRef.current = next;
    setDraft(next);
    if (saveState === "error" || saveState === "saved") {
      setSaveState("idle");
      setErrorMessage("");
    }
    return next;
  }

  function queueSave(override?: StockDraftValues) {
    if (isNew || !row) return;
    const source = override ?? draftRef.current;
    const parsed = draftToStockItemInput(source);
    if (!parsed.ok) {
      setSaveState("error");
      setErrorMessage(parsed.message);
      return;
    }
    const serialized = JSON.stringify(parsed.value);
    if (serialized === baselineRef.current && inFlightRef.current === 0) {
      if (saveState === "error") {
        setSaveState("idle");
        setErrorMessage("");
      }
      return;
    }

    const seq = ++saveSeqRef.current;
    inFlightRef.current += 1;
    setSaveState("saving");
    setErrorMessage("");
    if (savedTimerRef.current) {
      clearTimeout(savedTimerRef.current);
      savedTimerRef.current = null;
    }

    const payload: StockItemInput = parsed.value;
    const productId = row.id;
    const run = async () => {
      if (serialized === baselineRef.current) {
        inFlightRef.current -= 1;
        if (mountedRef.current && seq === saveSeqRef.current) setSaveState("idle");
        return;
      }
      try {
        const result = await updateStockItemAction({ id: productId, ...payload });
        if (!result.ok) {
          if (mountedRef.current && seq === saveSeqRef.current) {
            setSaveState("error");
            setErrorMessage(result.error);
          }
          return;
        }
        baselineRef.current = serializeRow(result.data);
        if (mountedRef.current && seq === saveSeqRef.current) {
          setSaveState("saved");
          savedTimerRef.current = setTimeout(() => {
            if (mountedRef.current && seq === saveSeqRef.current) setSaveState("idle");
          }, 1800);
        }
        onSaved?.(result.data);
      } catch (error) {
        if (mountedRef.current && seq === saveSeqRef.current) {
          setSaveState("error");
          setErrorMessage(error instanceof Error ? error.message : "Could not save. Try again.");
        }
      } finally {
        inFlightRef.current -= 1;
      }
    };
    chainRef.current = chainRef.current.then(run, run);
  }

  function changeStatus(next: StockPublishStatus) {
    const nextDraft = updateField("publishStatus", next);
    if (!isNew) queueSave(nextDraft);
  }

  async function handleCreate() {
    if (!isNew) return;
    const parsed = draftToStockItemInput(draftRef.current);
    if (!parsed.ok) {
      setSaveState("error");
      setErrorMessage(parsed.message);
      return;
    }
    setSaveState("saving");
    setErrorMessage("");
    try {
      const result = await createStockItemAction(parsed.value);
      if (!result.ok) {
        if (!mountedRef.current) return;
        setSaveState("error");
        const details = result.fieldErrors ? Object.values(result.fieldErrors) : [];
        setErrorMessage(details.length ? details.join(" ") : result.error);
        return;
      }
      if (!mountedRef.current) return;
      setSaveState("saved");
      onCreated?.(tempId ?? "", result.data);
    } catch (error) {
      if (!mountedRef.current) return;
      setSaveState("error");
      setErrorMessage(error instanceof Error ? error.message : "Could not add item. Try again.");
    }
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      if (isNew) {
        void handleCreate();
      } else {
        event.currentTarget.blur();
      }
    } else if (event.key === "Escape") {
      event.currentTarget.blur();
    }
  }

  function handleBlur() {
    if (!isNew) queueSave();
  }

  const stockParsed = parseStockQuantity(draft.stock);
  const thresholdParsed = parseOptionalWholeNumber(draft.lowStockThreshold);
  const level =
    stockParsed.ok && thresholdParsed.ok
      ? stockLevelFor(stockParsed.value, thresholdParsed.value)
      : null;
  const archived = draft.publishStatus === "archived";
  const isSaving = saveState === "saving";
  const invalid = saveState === "error";
  const itemName = draft.name.trim() || row?.name || "new stock item";
  const rowBackground = isNew
    ? "bg-brand-pale/30"
    : archived
      ? "bg-tile/70"
      : "bg-white";
  const hasCurrentCategory =
    !row?.categoryId || categories.some((category) => category.id === row.categoryId);

  return (
    <>
      <motion.tr
        layout="position"
        transition={SPRING_LAYOUT}
        className={`${rowBackground} align-middle`}
        data-stock-row={row?.id ?? "new"}
      >
        <td className="border-b border-r border-admin-line px-1.5 py-1 text-center">
          {isNew ? null : (
            <input
              type="checkbox"
              checked={Boolean(selected)}
              onChange={(event) => onSelect?.(event.target.checked)}
              aria-label={`Select ${itemName}`}
              className="h-3.5 w-3.5 accent-brand"
            />
          )}
        </td>
        <td className="border-b border-r border-admin-line px-1 py-1 text-center text-[11px] text-admin-muted">
          {isNew ? "New" : displayIndex ?? "—"}
        </td>
        <td className="border-b border-r border-admin-line p-1">
          <input
            type="text"
            value={draft.sku}
            onChange={(event) => updateField("sku", event.target.value)}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
            placeholder="SKU"
            aria-label={`SKU for ${itemName}`}
            autoComplete="off"
            spellCheck={false}
            className={inputClassName(invalid)}
          />
        </td>
        <td className="border-b border-r border-admin-line p-1">
          <input
            type="text"
            value={draft.name}
            onChange={(event) => updateField("name", event.target.value)}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
            placeholder="Item name"
            aria-label={`Item name for ${itemName}`}
            autoComplete="off"
            className={inputClassName(invalid)}
          />
        </td>
        <td className="border-b border-r border-admin-line p-1">
          <select
            value={draft.categoryId}
            onChange={(event) => {
              const nextDraft = updateField("categoryId", event.target.value);
              if (!isNew && event.target.value) queueSave(nextDraft);
            }}
            onBlur={handleBlur}
            aria-label={`Category for ${itemName}`}
            className={`${inputClassName(invalid)} cursor-pointer`}
          >
            {isNew ? <option value="">Uncategorised</option> : null}
            {!isNew && row?.categoryId && !hasCurrentCategory ? (
              <option value={row.categoryId}>{row.categoryName}</option>
            ) : null}
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.parentName ? `${category.parentName} / ${category.name}` : category.name}
              </option>
            ))}
          </select>
        </td>
        <td className="border-b border-r border-admin-line p-1">
          <select
            value={draft.publishStatus}
            onChange={(event) => changeStatus(event.target.value as StockPublishStatus)}
            onBlur={handleBlur}
            aria-label={`Website status for ${itemName}`}
            title="Stock only hides the item from the website. Published shows it in the storefront."
            className={`${inputClassName(invalid)} cursor-pointer font-semibold ${STATUS_TEXT_CLASS[draft.publishStatus]}`}
          >
            <option value="draft">{STOCK_PUBLISH_LABELS.draft}</option>
            <option value="active">{STOCK_PUBLISH_LABELS.active}</option>
            <option value="archived">{STOCK_PUBLISH_LABELS.archived}</option>
          </select>
        </td>
        <td className="border-b border-r border-admin-line px-1.5 py-1">
          {level ? (
            <StatusBadge label={STOCK_LEVEL_LABELS[level]} tone={statusToneFor(level)} />
          ) : (
            <span className="text-[11px] text-admin-muted">—</span>
          )}
        </td>
        <td className="border-b border-r border-admin-line p-1">
          <input
            type="text"
            inputMode="numeric"
            value={draft.stock}
            onChange={(event) => updateField("stock", event.target.value)}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
            aria-label={`Stock quantity for ${itemName}`}
            autoComplete="off"
            className={`${inputClassName(invalid)} text-right font-medium tabular-nums`}
          />
        </td>
        <td className="border-b border-r border-admin-line p-1">
          <input
            type="text"
            value={draft.unit}
            onChange={(event) => updateField("unit", event.target.value)}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
            placeholder="pcs"
            aria-label={`Unit for ${itemName}`}
            autoComplete="off"
            className={inputClassName(invalid)}
          />
        </td>
        <td className="border-b border-r border-admin-line p-1">
          <input
            type="text"
            inputMode="numeric"
            value={draft.lowStockThreshold}
            onChange={(event) => updateField("lowStockThreshold", event.target.value)}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
            placeholder="5"
            aria-label={`Minimum stock level for ${itemName}`}
            autoComplete="off"
            className={`${inputClassName(invalid)} text-right tabular-nums`}
          />
        </td>
        <td className="border-b border-r border-admin-line p-1">
          <div className="flex items-center gap-1">
            {currencySymbol ? (
              <span className="shrink-0 text-[10px] font-medium text-admin-muted">{currencySymbol}</span>
            ) : null}
            <input
              type="text"
              inputMode="decimal"
              value={draft.costPrice}
              onChange={(event) => updateField("costPrice", event.target.value)}
              onBlur={handleBlur}
              onKeyDown={handleKeyDown}
              placeholder="—"
              aria-label={`Cost price for ${itemName}`}
              autoComplete="off"
              className={`${inputClassName(invalid)} text-right tabular-nums`}
            />
          </div>
        </td>
        <td className="border-b border-r border-admin-line p-1">
          <div className="flex items-center gap-1">
            {currencySymbol ? (
              <span className="shrink-0 text-[10px] font-medium text-admin-muted">{currencySymbol}</span>
            ) : null}
            <input
              type="text"
              inputMode="decimal"
              value={draft.price}
              onChange={(event) => updateField("price", event.target.value)}
              onBlur={handleBlur}
              onKeyDown={handleKeyDown}
              placeholder="On request"
              aria-label={`Selling price for ${itemName}`}
              autoComplete="off"
              className={`${inputClassName(invalid)} text-right tabular-nums`}
            />
          </div>
        </td>
        <td className="border-b border-r border-admin-line p-1">
          <input
            type="text"
            value={draft.supplier}
            onChange={(event) => updateField("supplier", event.target.value)}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
            placeholder="Supplier"
            aria-label={`Supplier for ${itemName}`}
            autoComplete="off"
            className={inputClassName(invalid)}
          />
        </td>
        <td className="border-b border-r border-admin-line p-1">
          <input
            type="text"
            value={draft.location}
            onChange={(event) => updateField("location", event.target.value)}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
            placeholder="Shelf / store"
            aria-label={`Location for ${itemName}`}
            autoComplete="off"
            className={inputClassName(invalid)}
          />
        </td>
        <td className="border-b border-r border-admin-line p-1">
          <input
            type="text"
            value={draft.note}
            onChange={(event) => updateField("note", event.target.value)}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
            placeholder="Stock note"
            aria-label={`Stock note for ${itemName}`}
            autoComplete="off"
            className={inputClassName(invalid)}
          />
        </td>
        <td className="border-b border-r border-admin-line px-2 py-1 text-[11px] text-admin-muted">
          {row ? formatStockDateTime(row.updatedAt) : "Not saved"}
        </td>
        <td className="border-b border-admin-line px-1.5 py-1">
          {isNew ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => void handleCreate()}
                disabled={isSaving}
                className="inline-flex h-7 items-center gap-1 rounded-[4px] bg-brand px-2 text-[11px] font-medium text-white transition-colors hover:bg-brand-deep disabled:opacity-60"
              >
                {isSaving ? (
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                ) : (
                  <Plus className="h-3 w-3" aria-hidden="true" />
                )}
                Add
              </button>
              <button
                type="button"
                onClick={() => onCancelNew?.(tempId ?? "")}
                disabled={isSaving}
                className={iconButtonClass}
                aria-label="Cancel new row"
                title="Cancel new row"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1">
              {saveState === "saving" ? (
                <Loader2
                  className="h-3.5 w-3.5 shrink-0 animate-spin text-admin-muted"
                  aria-label="Saving"
                />
              ) : saveState === "saved" ? (
                <Check className="h-3.5 w-3.5 shrink-0 text-success" aria-label="Saved" />
              ) : saveState === "error" ? (
                <AlertCircle className="h-3.5 w-3.5 shrink-0 text-danger" aria-label="Save failed" />
              ) : null}
              {draft.publishStatus === "active" ? (
                <button
                  type="button"
                  onClick={() => changeStatus("draft")}
                  className={iconButtonClass}
                  aria-label={`Hide ${itemName} from the website (move to stock only)`}
                  title="Move to stock only (hide from website)"
                >
                  <GlobeLock className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => changeStatus("active")}
                  className={iconButtonClass}
                  aria-label={`Publish ${itemName} to the website`}
                  title="Publish to website"
                >
                  <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
              {draft.publishStatus === "archived" ? (
                <button
                  type="button"
                  onClick={() => changeStatus("draft")}
                  className={iconButtonClass}
                  aria-label={`Restore ${itemName} to stock only`}
                  title="Restore (stock only, hidden from website)"
                >
                  <ArchiveRestore className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => changeStatus("archived")}
                  className={iconButtonClass}
                  aria-label={`Archive ${itemName}`}
                  title="Archive item"
                >
                  <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => row && onDelete?.(row)}
                className={`${iconButtonClass} hover:border-danger/40 hover:text-danger`}
                aria-label={`Delete ${itemName}`}
                title="Delete item permanently"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </td>
      </motion.tr>
      {saveState === "error" && errorMessage ? (
        <tr className="bg-danger-pale">
          <td
            colSpan={STOCK_GRID_COLUMN_COUNT}
            className="border-b border-admin-line px-3 py-2 text-[12px] text-danger"
            role="alert"
          >
            {isNew ? "Could not add item: " : `Could not save ${itemName}: `}
            {errorMessage}
          </td>
        </tr>
      ) : null}
    </>
  );
}
