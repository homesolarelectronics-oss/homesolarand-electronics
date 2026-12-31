import Link from "next/link";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import {
  PurchaseOrderEditor,
  type PurchaseOrderProductOption,
} from "@/components/admin/purchasing/PurchaseOrderEditor";
import { guardPage } from "@/lib/admin/page-guard";
import { connectToDatabase } from "@/lib/mongodb";
import { Product } from "@/models/Product";
import { Supplier } from "@/models/Supplier";

export const metadata = { title: "New purchase order" };

export default async function NewPurchaseOrderPage() {
  await guardPage("inventory:write");
  await connectToDatabase();

  const [suppliers, products] = await Promise.all([
    Supplier.find({ active: { $ne: false } }).sort({ name: 1 }).select("name").lean(),
    Product.find({ publishStatus: { $ne: "archived" } })
      .sort({ name: 1 })
      .limit(500)
      .select("name sku costPrice stock supplier")
      .lean(),
  ]);

  if (!suppliers.length) {
    return (
      <>
        <PageHeader
          title="New purchase order"
          description="Add a supplier before creating a purchase order."
          breadcrumbs={[
            { label: "Catalog" },
            { label: "Purchase orders", href: "/admin/purchase-orders" },
            { label: "New" },
          ]}
        />
        <PageBody>
          <div className="rounded-[8px] border border-dashed border-admin-line bg-white p-8 text-center">
            <p className="text-[14px] font-semibold text-ink">No active suppliers yet</p>
            <p className="mt-1 text-[13px] text-admin-muted">
              Create a supplier first, then return here to order stock from them.
            </p>
            <Link
              href="/admin/suppliers/new"
              className="mt-4 inline-flex h-9 items-center rounded-[6px] bg-navy px-3.5 text-[13px] font-medium text-white hover:bg-navy-deep"
            >
              New supplier
            </Link>
          </div>
        </PageBody>
      </>
    );
  }

  const productOptions: PurchaseOrderProductOption[] = products.map((product) => ({
    id: String(product._id),
    name: product.name,
    sku: product.sku ?? "",
    costPrice: product.costPrice ?? null,
    stock: product.stock ?? 0,
    supplier: product.supplier ?? "",
  }));

  return (
    <>
      <PageHeader
        title="New purchase order"
        description="Choose a supplier, add the products and quantities, and save the order."
        breadcrumbs={[
          { label: "Catalog" },
          { label: "Purchase orders", href: "/admin/purchase-orders" },
          { label: "New" },
        ]}
      />
      <PageBody>
        <PurchaseOrderEditor
          initial={{
            supplierId: "",
            expectedAt: "",
            notes: "",
            items: [],
          }}
          suppliers={suppliers.map((supplier) => ({ id: String(supplier._id), name: supplier.name }))}
          products={productOptions}
        />
      </PageBody>
    </>
  );
}
