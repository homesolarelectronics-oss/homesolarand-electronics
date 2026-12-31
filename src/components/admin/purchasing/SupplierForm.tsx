"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import {
  deleteSupplierAction,
  saveSupplierAction,
} from "@/app/(admin)/admin/(dashboard)/purchasing/actions";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { Field, FieldGrid, FormSection } from "@/components/admin/FormSection";
import { SettingsSectionForm, fieldError, useSectionForm } from "@/components/admin/settings/SettingsForm";
import { useToast } from "@/components/admin/ToastProvider";

export type SupplierFormValues = {
  id?: string;
  name: string;
  contactName: string;
  phone: string;
  email: string;
  address: string;
  leadTimeDays: number;
  notes: string;
  active: boolean;
};

export function SupplierForm({
  initial,
  productCount = 0,
  orderCount = 0,
}: {
  initial: SupplierFormValues;
  productCount?: number;
  orderCount?: number;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [deleting, startDelete] = useTransition();
  const isNew = !initial.id;

  const form = useSectionForm<SupplierFormValues, { id: string }>(initial, async (value) => {
    const result = await saveSupplierAction(value);
    if (result.ok && isNew) router.replace(`/admin/suppliers/${result.data.id}`);
    return result;
  });
  const { value, setValue } = form;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0">
        <SettingsSectionForm form={form} label="Supplier changes are not saved yet.">
          <FormSection
            title="Supplier details"
            description="Contact information and the default lead time used when planning restocks."
          >
            <div className="space-y-4">
              <FieldGrid>
                <Field label="Supplier name" htmlFor="supplier-name" error={fieldError(form, "name")}>
                  <input
                    id="supplier-name"
                    className="admin-field"
                    value={value.name}
                    onChange={(event) => setValue({ ...value, name: event.target.value })}
                    placeholder="e.g. Kigali Solar Distributors"
                  />
                </Field>
                <Field label="Contact person" htmlFor="supplier-contact">
                  <input
                    id="supplier-contact"
                    className="admin-field"
                    value={value.contactName}
                    onChange={(event) => setValue({ ...value, contactName: event.target.value })}
                  />
                </Field>
              </FieldGrid>
              <FieldGrid>
                <Field label="Phone" htmlFor="supplier-phone" error={fieldError(form, "phone")}>
                  <input
                    id="supplier-phone"
                    className="admin-field"
                    value={value.phone}
                    onChange={(event) => setValue({ ...value, phone: event.target.value })}
                    placeholder="+250 788 000 000"
                  />
                </Field>
                <Field label="Email" htmlFor="supplier-email" error={fieldError(form, "email")}>
                  <input
                    id="supplier-email"
                    type="email"
                    className="admin-field"
                    value={value.email}
                    onChange={(event) => setValue({ ...value, email: event.target.value })}
                  />
                </Field>
              </FieldGrid>
              <Field label="Address" htmlFor="supplier-address">
                <input
                  id="supplier-address"
                  className="admin-field"
                  value={value.address}
                  onChange={(event) => setValue({ ...value, address: event.target.value })}
                />
              </Field>
              <FieldGrid>
                <Field
                  label="Lead time (days)"
                  htmlFor="supplier-lead"
                  hint="Typical number of days between placing an order and receiving stock."
                  error={fieldError(form, "leadTimeDays")}
                >
                  <input
                    id="supplier-lead"
                    type="number"
                    min={0}
                    max={180}
                    className="admin-field"
                    value={value.leadTimeDays}
                    onChange={(event) =>
                      setValue({ ...value, leadTimeDays: Number(event.target.value) || 0 })
                    }
                  />
                </Field>
                <Field label="Status" htmlFor="supplier-active">
                  <label className="flex h-10 items-center gap-2 text-[13px] text-ink">
                    <input
                      id="supplier-active"
                      type="checkbox"
                      checked={value.active}
                      onChange={(event) => setValue({ ...value, active: event.target.checked })}
                      className="h-4 w-4"
                    />
                    Active supplier
                  </label>
                </Field>
              </FieldGrid>
              <Field label="Notes" htmlFor="supplier-notes" error={fieldError(form, "notes")}>
                <textarea
                  id="supplier-notes"
                  rows={4}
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
          <h2 className="text-[13px] font-semibold text-ink">Overview</h2>
          <dl className="mt-3 space-y-2 text-[12px]">
            <div className="flex justify-between gap-2">
              <dt className="text-admin-muted">Linked products</dt>
              <dd className="text-ink">{productCount}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-admin-muted">Purchase orders</dt>
              <dd className="text-ink">{orderCount}</dd>
            </div>
          </dl>
        </div>

        <Link
          href="/admin/suppliers"
          className="inline-flex h-9 w-full items-center justify-center rounded-[6px] border border-admin-line bg-white px-3 text-[12px] font-medium text-ink hover:bg-tile"
        >
          Back to suppliers
        </Link>

        {!isNew ? (
          <div className="rounded-[8px] border border-danger/25 bg-white p-4">
            <p className="text-[12px] font-semibold text-ink">Delete supplier</p>
            <p className="mt-1 text-[11px] leading-5 text-admin-muted">
              Only suppliers without purchase orders can be deleted. Archive suppliers you want to keep for history.
            </p>
            <div className="mt-3">
              <ConfirmDialog
                trigger={
                  <button
                    type="button"
                    className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-danger/30 bg-white px-3 text-[11px] font-medium text-danger hover:bg-danger-pale"
                  >
                    <Trash2 className="h-3 w-3" />
                    Delete supplier
                  </button>
                }
                title="Delete this supplier"
                description={`Delete ${value.name || "this supplier"}? This cannot be undone.`}
                confirmLabel="Delete"
                pending={deleting}
                onConfirm={() =>
                  startDelete(async () => {
                    if (!value.id) return;
                    const result = await deleteSupplierAction({ id: value.id });
                    if (!result.ok) {
                      toast(result.error, "error");
                      return;
                    }
                    toast("Supplier deleted.");
                    router.push("/admin/suppliers");
                    router.refresh();
                  })
                }
              />
            </div>
          </div>
        ) : null}
      </aside>
    </div>
  );
}
