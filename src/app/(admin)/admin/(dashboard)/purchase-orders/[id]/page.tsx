import Link from "next/link";
import { notFound } from "next/navigation";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge, labelize, statusToneFor } from "@/components/admin/StatusBadge";
import { PurchaseOrderActions } from "@/components/admin/purchasing/PurchaseOrderActions";
import { guardPage } from "@/lib/admin/page-guard";
import { getSetting } from "@/lib/admin/settings";
import { connectToDatabase } from "@/lib/mongodb";
import { PurchaseOrder } from "@/models/PurchaseOrder";
import { Supplier } from "@/models/Supplier";

export const metadata = { title: "Purchase order" };

function formatDate(value: Date | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-GB");
}

export default async function PurchaseOrderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await guardPage("inventory:read");
  const { id } = await params;
  await connectToDatabase();

  const order = await PurchaseOrder.findById(id).lean();
  if (!order) notFound();

  const [supplier, general] = await Promise.all([
    Supplier.findById(order.supplierId).lean(),
    getSetting("general"),
  ]);
  const symbol = general.currencySymbol;

  return (
    <>
      <PageHeader
        title={order.orderNumber}
        description={`Purchase order for ${supplier?.name ?? "unknown supplier"}.`}
        breadcrumbs={[
          { label: "Catalog" },
          { label: "Purchase orders", href: "/admin/purchase-orders" },
          { label: order.orderNumber },
        ]}
        action={
          order.status === "ordered" ? (
            <Link
              href={`/admin/purchase-orders/${String(order._id)}/edit`}
              className="inline-flex h-9 items-center rounded-[6px] border border-admin-line bg-white px-3.5 text-[13px] font-medium text-ink hover:bg-tile"
            >
              Edit order
            </Link>
          ) : null
        }
      />
      <PageBody>
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0 space-y-4">
            <section className="rounded-[8px] border border-admin-line bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-[14px] font-semibold text-ink">Items</h2>
                  <p className="mt-0.5 text-[12px] text-admin-muted">
                    Quantities are added to stock when the order is marked received.
                  </p>
                </div>
                <StatusBadge label={labelize(order.status)} tone={statusToneFor(order.status)} />
              </div>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[520px] text-left text-[13px]">
                  <thead className="border-b border-admin-line text-[11px] uppercase tracking-[0.06em] text-admin-muted">
                    <tr>
                      <th className="py-2 pr-3 font-medium">Product</th>
                      <th className="py-2 pr-3 font-medium">SKU</th>
                      <th className="py-2 pr-3 text-right font-medium">Qty</th>
                      <th className="py-2 pr-3 text-right font-medium">Received</th>
                      <th className="py-2 pr-3 text-right font-medium">Unit cost</th>
                      <th className="py-2 text-right font-medium">Line total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-admin-line">
                    {order.items.map((item, index) => (
                      <tr key={`${String(item.productId)}-${index}`}>
                        <td className="py-2.5 pr-3 text-ink">{item.name}</td>
                        <td className="py-2.5 pr-3 font-mono text-[12px] text-admin-muted">
                          {item.sku || "—"}
                        </td>
                        <td className="py-2.5 pr-3 text-right text-ink">{item.quantity}</td>
                        <td className="py-2.5 pr-3 text-right text-ink">{item.receivedQuantity}</td>
                        <td className="py-2.5 pr-3 text-right text-ink">
                          {symbol}
                          {item.unitCost.toLocaleString("en-US", { maximumFractionDigits: 2 })}
                        </td>
                        <td className="py-2.5 text-right font-medium text-ink">
                          {symbol}
                          {(item.quantity * item.unitCost).toLocaleString("en-US", {
                            maximumFractionDigits: 2,
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="border-t border-admin-line">
                    <tr>
                      <td colSpan={5} className="py-2.5 pr-3 text-right font-semibold text-ink">
                        Total
                      </td>
                      <td className="py-2.5 text-right font-semibold text-ink">
                        {symbol}
                        {order.total.toLocaleString("en-US", { maximumFractionDigits: 2 })}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              {order.notes ? (
                <p className="mt-4 border-t border-admin-line pt-3 text-[12px] leading-5 text-admin-muted">
                  Notes: {order.notes}
                </p>
              ) : null}
            </section>

            <section className="rounded-[8px] border border-admin-line bg-white p-5">
              <h2 className="text-[14px] font-semibold text-ink">Actions</h2>
              <div className="mt-3">
                <PurchaseOrderActions
                  orderId={String(order._id)}
                  orderNumber={order.orderNumber}
                  status={order.status}
                />
              </div>
            </section>
          </div>

          <aside className="space-y-4">
            <div className="rounded-[8px] border border-admin-line bg-white p-5">
              <h2 className="text-[14px] font-semibold text-ink">Details</h2>
              <dl className="mt-3 space-y-2.5 text-[12px]">
                <div className="flex justify-between gap-3">
                  <dt className="text-admin-muted">Supplier</dt>
                  <dd className="text-right text-ink">
                    {supplier ? (
                      <Link
                        href={`/admin/suppliers/${String(supplier._id)}`}
                        className="hover:underline"
                      >
                        {supplier.name}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-admin-muted">Ordered</dt>
                  <dd className="text-ink">{formatDate(order.orderedAt ?? order.createdAt)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-admin-muted">Expected</dt>
                  <dd className="text-ink">{formatDate(order.expectedAt)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-admin-muted">Received</dt>
                  <dd className="text-ink">{formatDate(order.receivedAt)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-admin-muted">Created by</dt>
                  <dd className="break-all text-right text-ink">{order.createdBy || "—"}</dd>
                </div>
              </dl>
            </div>
            <Link
              href="/admin/purchase-orders"
              className="inline-flex h-9 w-full items-center justify-center rounded-[6px] border border-admin-line bg-white px-3 text-[12px] font-medium text-ink hover:bg-tile"
            >
              Back to purchase orders
            </Link>
          </aside>
        </div>
      </PageBody>
    </>
  );
}
