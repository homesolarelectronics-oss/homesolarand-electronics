import Link from "next/link";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { DataTable, type AdminTableRow } from "@/components/admin/DataTable";
import { labelize, statusToneFor } from "@/components/admin/StatusBadge";
import { guardPage } from "@/lib/admin/page-guard";
import { getSetting } from "@/lib/admin/settings";
import { connectToDatabase } from "@/lib/mongodb";
import { PurchaseOrder } from "@/models/PurchaseOrder";
import { Supplier } from "@/models/Supplier";

export const metadata = { title: "Purchase orders" };

function formatDate(value: Date | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-GB");
}

export default async function PurchaseOrdersPage() {
  await guardPage("inventory:read");
  await connectToDatabase();

  const [orders, suppliers, general] = await Promise.all([
    PurchaseOrder.find({}).sort({ createdAt: -1 }).limit(500).lean(),
    Supplier.find({}).select("name").lean(),
    getSetting("general"),
  ]);
  const supplierName = new Map(suppliers.map((supplier) => [String(supplier._id), supplier.name]));
  const symbol = general.currencySymbol;

  const rows: AdminTableRow[] = orders.map((order) => {
    const openLines = order.items.filter((item) => item.receivedQuantity < item.quantity).length;
    return {
      id: String(order._id),
      label: order.orderNumber,
      cells: {
        number: {
          label: order.orderNumber,
          href: `/admin/purchase-orders/${String(order._id)}`,
          sub: `${order.items.length} line${order.items.length === 1 ? "" : "s"}`,
        },
        supplier: { label: supplierName.get(String(order.supplierId)) ?? "—" },
        status: {
          label: labelize(order.status),
          tone: statusToneFor(order.status),
          sortValue: order.status,
        },
        items: { label: String(order.items.length), sortValue: order.items.length },
        total: {
          label: `${symbol}${order.total.toLocaleString("en-US", { maximumFractionDigits: 2 })}`,
          sortValue: order.total,
        },
        expected: {
          label: formatDate(order.expectedAt),
          sub: order.status === "received" ? `Received ${formatDate(order.receivedAt)}` : undefined,
          sortValue: order.expectedAt ? new Date(order.expectedAt).toISOString() : "9999",
        },
        created: {
          label: formatDate(order.createdAt),
          sortValue: order.createdAt ? new Date(order.createdAt).toISOString() : "",
        },
        ...(openLines < order.items.length
          ? { open: { label: `${openLines} open`, sortValue: openLines } }
          : {}),
      },
    };
  });

  return (
    <>
      <PageHeader
        title="Purchase orders"
        description="Stock ordered from suppliers. Receiving a purchase order adds the quantities to product stock."
        breadcrumbs={[{ label: "Catalog" }, { label: "Purchase orders" }]}
        action={
          <Link
            href="/admin/purchase-orders/new"
            className="inline-flex h-9 items-center rounded-[6px] bg-navy px-3.5 text-[13px] font-medium text-white hover:bg-navy-deep"
          >
            New purchase order
          </Link>
        }
      />
      <PageBody>
        <DataTable
          columns={[
            { key: "number", header: "Order" },
            { key: "supplier", header: "Supplier" },
            { key: "status", header: "Status" },
            { key: "items", header: "Lines", align: "right" },
            { key: "total", header: "Total", align: "right" },
            { key: "expected", header: "Expected" },
            { key: "created", header: "Created", hideByDefault: true },
            { key: "open", header: "Open", hideByDefault: true },
          ]}
          rows={rows}
          total={rows.length}
          page={1}
          pageSize={200}
          emptyTitle="No purchase orders yet"
          emptyDescription="Create a purchase order to track stock you have ordered from a supplier."
          defaultSort={{ key: "created", desc: true }}
          rowActions={[{ label: "Open", kind: "edit", hrefPrefix: "/admin/purchase-orders" }]}
        />
      </PageBody>
    </>
  );
}
