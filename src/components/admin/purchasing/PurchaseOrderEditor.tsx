"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { savePurchaseOrderAction } from "@/app/(admin)/admin/(dashboard)/purchasing/actions";
import { Field, FieldGrid, FormSection } from "@/components/admin/FormSection";
import { SettingsSectionForm, fieldError, useSectionForm } from "@/components/admin/settings/SettingsForm";

export type PurchaseOrderSupplierOption = { id: string; name: string };
export type PurchaseOrderProductOption = {
  id: string;
  name: string;
  sku: string;
  costPrice: number | null;
  stock: number;
  supplier: string;
};

export type PurchaseOrderItemValues = {
  productId: string;
  quantity: number;
  unitCost: number;
};

export type PurchaseOrderFormValues = {
  id?: string;
  supplierId: string;
  expectedAt: string;
  notes: string;
  items: PurchaseOrderItemValues[];
};

function toDateInput(value: string | null | undefined) {
  if (!value) return "";
  return value.slice(0, 10);
}

export function PurchaseOrderEditor({
  initial,
  suppliers,
  products,
}: {
  initial: {
    id?: string;
    orderNumber?: string;
    supplierId: string;
    expectedAt?: string | null;
    notes: string;
    items: PurchaseOrderItemValues[];
  };
  suppliers: PurchaseOrderSupplierOption[];
  products: PurchaseOrderProductOption[];
}) {
  const router = useRouter();
  const isNew = !initial.id;
  const startValues: PurchaseOrderFormValues = {
    id: initial.id,
    supplierId: initial.supplierId,
    expectedAt: toDateInput(initial.expectedAt),
    notes: initial.notes,
    items: initial.items.length ? initial.items : [{ productId: "", quantity: 1, unitCost: 0 }],
  };

  const form = useSectionForm<PurchaseOrderFormValues, { id: string }>(startValues, async (value) => {
    const result = await savePurchaseOrderAction({
      ...value,
      items: value.items.filter((item) => item.productId),
    });
    if (result.ok) {
      router.replace(`/admin/purchase-orders/${result.data.id}`);
    }
    return result;
  });
  const { value, setValue } = form;

  const productById = new Map(products.map((product) => [product.id, product]));
  const total = value.items.reduce(
    (sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unitCost) || 0),
    0,
  );

  const updateItem = (index: number, patch: Partial<PurchaseOrderItemValues>) => {
    setValue({
      ...value,
      items: value.items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...patch } : item,
      ),
    });
  };

  const addItem = () => {
    setValue({ ...value, items: [...value.items, { productId: "", quantity: 1, unitCost: 0 }] });
  };

  const removeItem = (index: number) => {
    setValue({ ...value, items: value.items.filter((_, itemIndex) => itemIndex !== index) });
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0">
        <SettingsSectionForm form={form} label="Purchase order changes are not saved yet.">
          <FormSection
            title={isNew ? "New purchase order" : `Purchase order ${initial.orderNumber ?? ""}`}
            description="Order stock from a supplier. Receiving the order adds every line to product stock and the stock history."
          >
            <div className="space-y-4">
              <FieldGrid>
                <Field label="Supplier" htmlFor="po-supplier" error={fieldError(form, "supplierId")}>
                  <select
                    id="po-supplier"
                    className="admin-field"
                    value={value.supplierId}
                    onChange={(event) => setValue({ ...value, supplierId: event.target.value })}
                  >
                    <option value="">Select supplier</option>
                    {suppliers.map((supplier) => (
                      <option key={supplier.id} value={supplier.id}>
                        {supplier.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Expected delivery date" htmlFor="po-expected" error={fieldError(form, "expectedAt")}>
                  <input
                    id="po-expected"
                    type="date"
                    className="admin-field"
                    value={value.expectedAt}
                    onChange={(event) => setValue({ ...value, expectedAt: event.target.value })}
                  />
                </Field>
              </FieldGrid>

              <div>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <h3 className="text-[13px] font-semibold text-ink">Order items</h3>
                  <button
                    type="button"
                    onClick={addItem}
                    className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-admin-line bg-white px-2.5 text-[12px] font-medium text-ink hover:bg-tile"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add line
                  </button>
                </div>
                <div className="space-y-2">
                  {value.items.map((item, index) => (
                    <div
                      key={index}
                      className="grid gap-2 rounded-[6px] border border-admin-line bg-tile/40 p-3 sm:grid-cols-[minmax(0,1fr)_100px_120px_36px]"
                    >
                      <select
                        aria-label={`Product on line ${index + 1}`}
                        className="admin-field"
                        value={item.productId}
                        onChange={(event) => {
                          const product = productById.get(event.target.value);
                          updateItem(index, {
                            productId: event.target.value,
                            unitCost: product?.costPrice ?? 0,
                          });
                        }}
                      >
                        <option value="">Select product</option>
                        {products.map((product) => (
                          <option key={product.id} value={product.id}>
                            {product.name}
                            {product.sku ? ` (${product.sku})` : ""} · stock {product.stock}
                          </option>
                        ))}
                      </select>
                      <input
                        aria-label={`Quantity on line ${index + 1}`}
                        type="number"
                        min={1}
                        className="admin-field"
                        value={item.quantity}
                        onChange={(event) =>
                          updateItem(index, { quantity: Number(event.target.value) || 1 })
                        }
                      />
                      <input
                        aria-label={`Unit cost on line ${index + 1}`}
                        type="number"
                        min={0}
                        step="0.01"
                        className="admin-field"
                        value={item.unitCost}
                        onChange={(event) =>
                          updateItem(index, { unitCost: Number(event.target.value) || 0 })
                        }
                      />
                      <button
                        type="button"
                        onClick={() => removeItem(index)}
                        aria-label={`Remove line ${index + 1}`}
                        disabled={value.items.length === 1}
                        className="inline-flex h-10 items-center justify-center rounded-[6px] border border-admin-line bg-white text-admin-muted hover:text-danger disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
                {fieldError(form, "items") ? (
                  <p className="admin-error mt-2">{fieldError(form, "items")}</p>
                ) : null}
              </div>

              <Field label="Notes" htmlFor="po-notes" error={fieldError(form, "notes")}>
                <textarea
                  id="po-notes"
                  rows={3}
                  className="admin-field"
                  value={value.notes}
                  onChange={(event) => setValue({ ...value, notes: event.target.value })}
                />
              </Field>
            </div>
          </FormSection>
        </SettingsSectionForm>
      </div>

      <aside className="space-y-4">
        <div className="rounded-[8px] border border-admin-line bg-white p-4">
          <h2 className="text-[13px] font-semibold text-ink">Order summary</h2>
          <dl className="mt-3 space-y-2 text-[12px]">
            <div className="flex justify-between gap-2">
              <dt className="text-admin-muted">Lines</dt>
              <dd className="text-ink">{value.items.filter((item) => item.productId).length}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-admin-muted">Estimated total</dt>
              <dd className="text-ink">{total.toLocaleString("en-US", { maximumFractionDigits: 2 })}</dd>
            </div>
          </dl>
        </div>
        <Link
          href={initial.id ? `/admin/purchase-orders/${initial.id}` : "/admin/purchase-orders"}
          className="inline-flex h-9 w-full items-center justify-center rounded-[6px] border border-admin-line bg-white px-3 text-[12px] font-medium text-ink hover:bg-tile"
        >
          {initial.id ? "Back to order" : "Back to purchase orders"}
        </Link>
      </aside>
    </div>
  );
}
