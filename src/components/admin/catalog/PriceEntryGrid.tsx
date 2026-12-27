"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import * as Dialog from "@radix-ui/react-dialog";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { AlertCircle, Check, Loader2, MoreHorizontal, Pencil, Search, Trash2, X, ZoomIn } from "lucide-react";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { useToast } from "@/components/admin/ToastProvider";
import { ProductThumb } from "@/components/product/ProductThumb";
import {
  deletePriceEntryProductAction,
  updatePriceEntryAction,
} from "@/app/(admin)/admin/(dashboard)/price-entry/actions";
import {
  filterPriceEntryProducts,
  formatPriceInput,
  formatQuantityInput,
  parsePriceInput,
  parseQuantityInput,
  type PriceEntryCategoryOption,
  type PriceEntryField,
  type PriceEntryProduct,
  type PriceEntrySuperCategoryOption,
} from "@/lib/admin/price-entry";

type SaveStatus =
  | { state: "idle" }
  | { state: "saving" }
  | { state: "saved" }
  | { state: "error"; message: string };

type FieldRuntime = {
  seq: number;
  desired: number | null;
  lastEnqueuedSeq: number;
};

const DEBOUNCE_MS = 550;

function parseField(field: PriceEntryField, raw: string) {
  return field === "price" ? parsePriceInput(raw) : parseQuantityInput(raw);
}

function formatField(field: PriceEntryField, value: number | null) {
  return field === "price" ? formatPriceInput(value) : formatQuantityInput(value ?? 0);
}

function EntryField({
  field,
  productName,
  inputId,
  value,
  prefix,
  status,
  inputRef,
  onChange,
  onBlur,
  onKeyDown,
}: {
  field: PriceEntryField;
  productName: string;
  inputId: string;
  value: string;
  prefix?: string;
  status: SaveStatus;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  onChange: (value: string) => void;
  onBlur: (value: string) => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => void;
}) {
  const error = status.state === "error" ? status.message : null;
  const errorId = `${inputId}-error`;

  return (
    <div>
      <div className="flex items-center gap-1.5">
        {prefix ? <span className="shrink-0 text-[11px] font-medium text-admin-muted">{prefix}</span> : null}
        <div className="relative min-w-0 flex-1">
          <input
            ref={inputRef}
            id={inputId}
            type="text"
            inputMode={field === "price" ? "decimal" : "numeric"}
            autoComplete="off"
            spellCheck={false}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onBlur={(event) => onBlur(event.currentTarget.value)}
            onKeyDown={onKeyDown}
            data-entry-field={field}
            aria-label={`${field === "price" ? "Price" : "Quantity"} for ${productName}`}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            className={`h-9 w-full rounded-[5px] border bg-white px-2 pr-7 text-[13px] text-ink outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/15 ${
              error ? "border-danger" : "border-admin-line"
            }`}
          />
          {status.state === "saving" ? (
            <Loader2
              className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-admin-muted"
              aria-hidden="true"
            />
          ) : status.state === "saved" ? (
            <Check
              className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-success"
              aria-hidden="true"
            />
          ) : status.state === "error" ? (
            <AlertCircle
              className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-danger"
              aria-hidden="true"
            />
          ) : null}
        </div>
      </div>
      {error ? (
        <p id={errorId} className="mt-1 text-[10px] leading-4 text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function PriceEntryRow({
  product,
  currencySymbol,
  striped,
  onDelete,
  onSaved,
  onPreviewImage,
}: {
  product: PriceEntryProduct;
  currencySymbol: string;
  striped: boolean;
  onDelete: (product: PriceEntryProduct) => void;
  onSaved: (productId: string, saved: { price?: number | null; stock?: number }) => void;
  onPreviewImage: (product: PriceEntryProduct) => void;
}) {
  const [priceText, setPriceText] = useState(() => formatPriceInput(product.price));
  const [quantityText, setQuantityText] = useState(() => formatQuantityInput(product.stock));
  const [priceStatus, setPriceStatus] = useState<SaveStatus>({ state: "idle" });
  const [quantityStatus, setQuantityStatus] = useState<SaveStatus>({ state: "idle" });

  const priceInputRef = useRef<HTMLInputElement>(null);
  const focusPriceAfterMenuCloseRef = useRef(false);
  const runtimeRef = useRef<Record<PriceEntryField, FieldRuntime>>({
    price: { seq: 0, desired: product.price, lastEnqueuedSeq: 0 },
    quantity: { seq: 0, desired: product.stock, lastEnqueuedSeq: 0 },
  });
  const timersRef = useRef<Record<PriceEntryField, ReturnType<typeof setTimeout> | null>>({
    price: null,
    quantity: null,
  });
  const saveChainRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      if (timers.price) clearTimeout(timers.price);
      if (timers.quantity) clearTimeout(timers.quantity);
    };
  }, []);

  const setFieldStatus = (field: PriceEntryField, status: SaveStatus) => {
    if (field === "price") setPriceStatus(status);
    else setQuantityStatus(status);
  };

  const setFieldText = (field: PriceEntryField, text: string) => {
    if (field === "price") setPriceText(text);
    else setQuantityText(text);
  };

  const enqueueSave = (field: PriceEntryField, value: number | null, seq: number) => {
    const runtime = runtimeRef.current[field];
    runtime.lastEnqueuedSeq = seq;
    setFieldStatus(field, { state: "saving" });

    const run = async () => {
      try {
        const result =
          field === "price"
            ? await updatePriceEntryAction({ id: product.id, price: value })
            : await updatePriceEntryAction({ id: product.id, stock: value ?? 0 });
        if (seq !== runtimeRef.current[field].seq) return;
        if (!result.ok) {
          runtimeRef.current[field].lastEnqueuedSeq = -1;
          setFieldStatus(field, { state: "error", message: result.error });
          return;
        }
        onSaved(
          product.id,
          field === "price" ? { price: result.data.price } : { stock: result.data.stock },
        );
        setFieldStatus(field, { state: "saved" });
      } catch (error) {
        if (seq !== runtimeRef.current[field].seq) return;
        runtimeRef.current[field].lastEnqueuedSeq = -1;
        setFieldStatus(field, {
          state: "error",
          message: error instanceof Error ? error.message : "Could not save. Try again.",
        });
      }
    };

    saveChainRef.current = saveChainRef.current.then(run, run);
  };

  const handleChange = (field: PriceEntryField, raw: string) => {
    setFieldText(field, raw);
    const runtime = runtimeRef.current[field];
    runtime.seq += 1;

    if (timersRef.current[field]) {
      clearTimeout(timersRef.current[field]);
      timersRef.current[field] = null;
    }

    const parsed = parseField(field, raw);
    if (!parsed.ok) {
      setFieldStatus(field, { state: "error", message: parsed.message });
      return;
    }

    runtime.desired = parsed.value;
    setFieldStatus(field, { state: "idle" });
    timersRef.current[field] = setTimeout(() => {
      timersRef.current[field] = null;
      const current = runtimeRef.current[field];
      if (current.lastEnqueuedSeq === current.seq) return;
      enqueueSave(field, current.desired, current.seq);
    }, DEBOUNCE_MS);
  };

  const handleBlur = (field: PriceEntryField, raw: string) => {
    if (timersRef.current[field]) {
      clearTimeout(timersRef.current[field]);
      timersRef.current[field] = null;
    }

    const parsed = parseField(field, raw);
    if (!parsed.ok) {
      setFieldStatus(field, { state: "error", message: parsed.message });
      return;
    }

    const runtime = runtimeRef.current[field];
    runtime.desired = parsed.value;
    setFieldText(field, formatField(field, parsed.value));
    if (runtime.lastEnqueuedSeq === runtime.seq) return;
    enqueueSave(field, runtime.desired, runtime.seq);
  };

  const handleKeyDown = (field: PriceEntryField, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    const input = event.currentTarget;
    const grid = input.closest("[data-price-entry-grid]");
    if (!grid) {
      input.blur();
      return;
    }
    const inputs = Array.from(grid.querySelectorAll<HTMLInputElement>(`input[data-entry-field="${field}"]`));
    const index = inputs.indexOf(input);
    const next = inputs[index + (event.shiftKey ? -1 : 1)];
    if (next) {
      next.focus();
      next.select();
    } else {
      input.blur();
    }
  };

  const savedMessage = [
    priceStatus.state === "saving"
      ? "Saving price."
      : priceStatus.state === "saved"
        ? "Price saved."
        : "",
    quantityStatus.state === "saving"
      ? "Saving quantity."
      : quantityStatus.state === "saved"
        ? "Quantity saved."
        : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <tr className={`border-t border-admin-line align-middle hover:bg-tile/50 ${striped ? "bg-tile/25" : "bg-white"}`}>
      <td className="px-4 py-2">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onPreviewImage(product)}
            aria-label={`View image for ${product.name}`}
            className="group relative flex h-10 w-10 shrink-0 cursor-zoom-in items-center justify-center overflow-hidden rounded-[5px] border border-admin-line bg-white transition-colors hover:border-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <ProductThumb src={product.image} alt={product.name} sizes="40px" />
            <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-navy-deep/30 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
              <ZoomIn className="h-4 w-4 text-white" aria-hidden="true" />
            </span>
          </button>
          <Link
            href={`/admin/products/${product.id}`}
            title={`Edit ${product.name}`}
            className="block min-w-0 max-w-[420px] truncate rounded-[3px] text-[13px] font-medium text-ink transition-colors hover:text-brand-deep hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            {product.name}
          </Link>
        </div>
      </td>
      <td className="px-4 py-2">
        <span className="inline-flex items-center rounded-full border border-admin-line bg-tile px-2.5 py-1 text-[11px] font-medium text-admin-muted">
          {product.category}
        </span>
      </td>
      <td className="w-[190px] px-4 py-2">
        <EntryField
          field="price"
          productName={product.name}
          inputId={`price-${product.id}`}
          value={priceText}
          prefix={currencySymbol || undefined}
          status={priceStatus}
          inputRef={priceInputRef}
          onChange={(raw) => handleChange("price", raw)}
          onBlur={(raw) => handleBlur("price", raw)}
          onKeyDown={(event) => handleKeyDown("price", event)}
        />
      </td>
      <td className="w-[170px] px-4 py-2">
        <EntryField
          field="quantity"
          productName={product.name}
          inputId={`quantity-${product.id}`}
          value={quantityText}
          status={quantityStatus}
          onChange={(raw) => handleChange("quantity", raw)}
          onBlur={(raw) => handleBlur("quantity", raw)}
          onKeyDown={(event) => handleKeyDown("quantity", event)}
        />
      </td>
      <td className="w-12 px-3 py-2 text-right">
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              aria-label={`Actions for ${product.name}`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-[5px] text-admin-muted hover:bg-tile hover:text-ink data-[state=open]:bg-tile"
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={4}
              className="z-[80] min-w-[160px] rounded-[6px] border border-admin-line bg-white p-1 shadow-[0_12px_32px_rgba(16,24,40,0.12)]"
              onCloseAutoFocus={(event) => {
                if (!focusPriceAfterMenuCloseRef.current) return;
                focusPriceAfterMenuCloseRef.current = false;
                event.preventDefault();
                priceInputRef.current?.focus();
                priceInputRef.current?.select();
              }}
            >
              <DropdownMenu.Item
                onSelect={() => {
                  focusPriceAfterMenuCloseRef.current = true;
                }}
                className="flex cursor-pointer items-center gap-2 rounded-[4px] px-2 py-1.5 text-[12px] text-ink outline-none data-[highlighted]:bg-tile"
              >
                <Pencil className="h-3.5 w-3.5 text-admin-muted" aria-hidden="true" />
                Edit
              </DropdownMenu.Item>
              <DropdownMenu.Item
                onSelect={() => onDelete(product)}
                className="flex cursor-pointer items-center gap-2 rounded-[4px] px-2 py-1.5 text-[12px] text-danger outline-none data-[highlighted]:bg-danger-pale"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Delete
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
        {savedMessage ? (
          <span className="sr-only" aria-live="polite">
            {savedMessage}
          </span>
        ) : null}
      </td>
    </tr>
  );
}

export function PriceEntryGrid({
  products,
  superCategories,
  categories,
  currencySymbol,
}: {
  products: PriceEntryProduct[];
  superCategories: PriceEntrySuperCategoryOption[];
  categories: PriceEntryCategoryOption[];
  currencySymbol: string;
}) {
  const { toast } = useToast();
  const [rows, setRows] = useState(products);
  const [query, setQuery] = useState("");
  const [superCategoryId, setSuperCategoryId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [missingPrice, setMissingPrice] = useState(false);
  const [missingQuantity, setMissingQuantity] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PriceEntryProduct | null>(null);
  const [previewProduct, setPreviewProduct] = useState<PriceEntryProduct | null>(null);
  const [deleting, setDeleting] = useState(false);

  const availableCategories = useMemo(
    () =>
      superCategoryId
        ? categories.filter((category) => category.superCategoryId === superCategoryId)
        : categories,
    [categories, superCategoryId],
  );

  const hasActiveFilters =
    query.trim() !== "" ||
    Boolean(superCategoryId) ||
    Boolean(categoryId) ||
    missingPrice ||
    missingQuantity;

  const filtered = useMemo(
    () =>
      filterPriceEntryProducts(rows, {
        query,
        superCategoryId,
        categoryId,
        missingPrice,
        missingQuantity,
      }),
    [rows, query, superCategoryId, categoryId, missingPrice, missingQuantity],
  );

  const handleSuperCategoryChange = (value: string) => {
    setSuperCategoryId(value);
    if (!categoryId) return;
    const selected = categories.find((category) => category.id === categoryId);
    if (!selected || (value && selected.superCategoryId !== value)) setCategoryId("");
  };

  const clearFilters = () => {
    setQuery("");
    setSuperCategoryId("");
    setCategoryId("");
    setMissingPrice(false);
    setMissingQuantity(false);
  };

  const handleSaved = (
    productId: string,
    saved: { price?: number | null; stock?: number },
  ) => {
    setRows((current) =>
      current.map((row) => (row.id === productId ? { ...row, ...saved } : row)),
    );
  };

  const confirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    const target = deleteTarget;
    setDeleting(true);
    try {
      const result = await deletePriceEntryProductAction({ id: target.id });
      if (!result.ok) {
        toast(result.error, "error");
        return;
      }
      setRows((current) => current.filter((row) => row.id !== target.id));
      toast(`Deleted ${target.name}.`);
    } catch (error) {
      toast(error instanceof Error ? error.message : "Delete failed.", "error");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-[8px] border border-admin-line bg-white">
        <div className="flex flex-wrap items-end gap-2.5 border-b border-admin-line px-4 py-3">
          <div className="w-[220px] max-w-full">
            <label className="admin-label" htmlFor="price-entry-search">
              Search
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-admin-muted"
                aria-hidden="true"
              />
              <input
                id="price-entry-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Product or category"
                className="admin-field"
                style={{ paddingLeft: "2.125rem" }}
              />
            </div>
          </div>
          <div>
            <label className="admin-label" htmlFor="price-entry-super-category">
              Super category
            </label>
            <select
              id="price-entry-super-category"
              value={superCategoryId}
              onChange={(event) => handleSuperCategoryChange(event.target.value)}
              className="admin-field w-[180px]"
            >
              <option value="">All super categories</option>
              {superCategories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="admin-label" htmlFor="price-entry-category">
              Category
            </label>
            <select
              id="price-entry-category"
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
              className="admin-field w-[220px]"
            >
              <option value="">All categories</option>
              {availableCategories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="admin-label" htmlFor="price-entry-price">
              Price
            </label>
            <select
              id="price-entry-price"
              value={missingPrice ? "missing" : ""}
              onChange={(event) => setMissingPrice(event.target.value === "missing")}
              className="admin-field w-[145px]"
            >
              <option value="">All prices</option>
              <option value="missing">No price</option>
            </select>
          </div>
          <div>
            <label className="admin-label" htmlFor="price-entry-quantity">
              Quantity
            </label>
            <select
              id="price-entry-quantity"
              value={missingQuantity ? "missing" : ""}
              onChange={(event) => setMissingQuantity(event.target.value === "missing")}
              className="admin-field w-[155px]"
            >
              <option value="">All quantities</option>
              <option value="missing">No quantity</option>
            </select>
          </div>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex h-9 items-center rounded-[6px] border border-admin-line bg-white px-3 text-[12px] font-medium text-ink hover:bg-tile"
            >
              Clear filters
            </button>
          ) : null}
          <p className="ml-auto self-end pb-2 text-[12px] text-admin-muted" aria-live="polite">
            {hasActiveFilters
              ? `${filtered.length} of ${rows.length} products`
              : `${rows.length} ${rows.length === 1 ? "product" : "products"}`}
          </p>
        </div>

        {filtered.length ? (
          <div className="max-h-[calc(100vh-300px)] overflow-auto">
            <table data-price-entry-grid className="w-full min-w-[860px] border-collapse text-left">
              <thead className="sticky top-0 z-10 bg-tile">
                <tr>
                  <th scope="col" className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-admin-muted">
                    Product
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-admin-muted">
                    Category
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-admin-muted">
                    Price
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-admin-muted">
                    Quantity
                  </th>
                  <th scope="col" className="px-3 py-2.5">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((product, index) => (
                  <PriceEntryRow
                    key={product.id}
                    product={product}
                    currencySymbol={currencySymbol}
                    striped={index % 2 === 1}
                    onDelete={setDeleteTarget}
                    onSaved={handleSaved}
                    onPreviewImage={setPreviewProduct}
                  />
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-6 py-12 text-center">
            <h2 className="text-[14px] font-semibold text-ink">
              {rows.length ? "No products match these filters" : "No products yet"}
            </h2>
            <p className="mt-1 text-[12px] text-admin-muted">
              {rows.length
                ? "Try changing or clearing the filters."
                : "Products will appear here once they are added to the catalogue."}
            </p>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(next) => {
          if (!next) setDeleteTarget(null);
        }}
        title={deleteTarget ? `Delete ${deleteTarget.name}?` : "Delete product?"}
        description="This permanently removes the product from the catalogue and storefront. This cannot be undone."
        confirmLabel="Delete"
        pending={deleting}
        onConfirm={() => void confirmDelete()}
      />

      <Dialog.Root
        open={Boolean(previewProduct)}
        onOpenChange={(open) => {
          if (!open) setPreviewProduct(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[110] bg-navy-deep/70" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-[111] flex h-[min(78vh,820px)] max-h-[calc(100vh-32px)] w-[min(1080px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[10px] border border-admin-line bg-white shadow-[0_24px_60px_rgba(16,24,40,0.3)] focus:outline-none">
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-admin-line px-5 py-3.5">
              <div className="min-w-0">
                <Dialog.Title className="truncate text-[14px] font-semibold text-ink">
                  {previewProduct?.name ?? "Product image"}
                </Dialog.Title>
                <Dialog.Description className="mt-0.5 text-[11px] text-admin-muted">
                  {previewProduct?.category ?? "Product image"}
                </Dialog.Description>
              </div>
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label="Close image view"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[5px] text-admin-muted transition-colors hover:bg-tile hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </Dialog.Close>
            </div>
            <div className="relative min-h-0 w-full flex-1 bg-tile">
              {previewProduct ? (
                <Image
                  src={previewProduct.fullImage}
                  alt={previewProduct.name}
                  fill
                  sizes="(min-width: 1100px) 1040px, 95vw"
                  className="object-contain p-3"
                />
              ) : null}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
