import Link from "next/link";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { DataTable, type AdminTableRow } from "@/components/admin/DataTable";
import { labelize, statusToneFor } from "@/components/admin/StatusBadge";
import { guardPage } from "@/lib/admin/page-guard";
import { connectToDatabase } from "@/lib/mongodb";
import { Supplier } from "@/models/Supplier";
import { Product } from "@/models/Product";
import { PurchaseOrder } from "@/models/PurchaseOrder";

export const metadata = { title: "Suppliers" };

export default async function SuppliersPage() {
  await guardPage("inventory:read");
  await connectToDatabase();

  const [suppliers, productCounts, orderCounts] = await Promise.all([
    Supplier.find({}).sort({ name: 1 }).limit(500).lean(),
    Product.aggregate<{ _id: string; count: number }>([
      { $match: { supplier: { $nin: ["", null] } } },
      { $group: { _id: "$supplier", count: { $sum: 1 } } },
    ]),
    PurchaseOrder.aggregate<{ _id: unknown; count: number }>([
      { $group: { _id: "$supplierId", count: { $sum: 1 } } },
    ]),
  ]);

  const productCountByName = new Map(productCounts.map((entry) => [entry._id, entry.count]));
  const orderCountById = new Map(orderCounts.map((entry) => [String(entry._id), entry.count]));

  const rows: AdminTableRow[] = suppliers.map((supplier) => ({
    id: String(supplier._id),
    label: supplier.name,
    cells: {
      name: {
        label: supplier.name,
        href: `/admin/suppliers/${String(supplier._id)}`,
        sub: supplier.contactName || undefined,
      },
      contact: {
        label: supplier.phone || supplier.email || "—",
        sub: supplier.phone && supplier.email ? supplier.email : undefined,
      },
      lead: { label: `${supplier.leadTimeDays} days`, sortValue: supplier.leadTimeDays },
      products: {
        label: String(productCountByName.get(supplier.name) ?? 0),
        sortValue: productCountByName.get(supplier.name) ?? 0,
      },
      orders: {
        label: String(orderCountById.get(String(supplier._id)) ?? 0),
        sortValue: orderCountById.get(String(supplier._id)) ?? 0,
      },
      status: {
        label: supplier.active ? labelize("active") : labelize("archived"),
        tone: supplier.active ? statusToneFor("active") : statusToneFor("archived"),
        sortValue: supplier.active ? "active" : "archived",
      },
    },
  }));

  return (
    <>
      <PageHeader
        title="Suppliers"
        description="Vendors you order stock from, with contact details and default lead times."
        breadcrumbs={[{ label: "Catalog" }, { label: "Suppliers" }]}
        action={
          <Link
            href="/admin/suppliers/new"
            className="inline-flex h-9 items-center rounded-[6px] bg-navy px-3.5 text-[13px] font-medium text-white hover:bg-navy-deep"
          >
            New supplier
          </Link>
        }
      />
      <PageBody>
        <DataTable
          columns={[
            { key: "name", header: "Supplier" },
            { key: "contact", header: "Contact" },
            { key: "lead", header: "Lead time", align: "right" },
            { key: "products", header: "Products", align: "right" },
            { key: "orders", header: "Purchase orders", align: "right" },
            { key: "status", header: "Status" },
          ]}
          rows={rows}
          total={rows.length}
          page={1}
          pageSize={200}
          emptyTitle="No suppliers yet"
          emptyDescription="Add the vendors you buy stock from so you can create purchase orders and receive stock."
          rowActions={[{ label: "Edit", kind: "edit", hrefPrefix: "/admin/suppliers" }]}
        />
      </PageBody>
    </>
  );
}
