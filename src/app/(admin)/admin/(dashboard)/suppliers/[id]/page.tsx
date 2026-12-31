import { notFound } from "next/navigation";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { SupplierForm, type SupplierFormValues } from "@/components/admin/purchasing/SupplierForm";
import { guardPage } from "@/lib/admin/page-guard";
import { connectToDatabase } from "@/lib/mongodb";
import { Supplier } from "@/models/Supplier";
import { Product } from "@/models/Product";
import { PurchaseOrder } from "@/models/PurchaseOrder";

export const metadata = { title: "Edit supplier" };

export default async function EditSupplierPage({ params }: { params: Promise<{ id: string }> }) {
  await guardPage("inventory:read");
  const { id } = await params;
  await connectToDatabase();

  const supplier = await Supplier.findById(id).lean();
  if (!supplier) notFound();

  const [productCount, orderCount] = await Promise.all([
    Product.countDocuments({ supplier: supplier.name }),
    PurchaseOrder.countDocuments({ supplierId: supplier._id }),
  ]);

  const initial: SupplierFormValues = {
    id: String(supplier._id),
    name: supplier.name,
    contactName: supplier.contactName ?? "",
    phone: supplier.phone ?? "",
    email: supplier.email ?? "",
    address: supplier.address ?? "",
    leadTimeDays: supplier.leadTimeDays ?? 14,
    notes: supplier.notes ?? "",
    active: supplier.active !== false,
  };

  return (
    <>
      <PageHeader
        title={supplier.name}
        description="Supplier details, contact information and default lead time."
        breadcrumbs={[
          { label: "Catalog" },
          { label: "Suppliers", href: "/admin/suppliers" },
          { label: supplier.name },
        ]}
      />
      <PageBody>
        <SupplierForm initial={initial} productCount={productCount} orderCount={orderCount} />
      </PageBody>
    </>
  );
}
