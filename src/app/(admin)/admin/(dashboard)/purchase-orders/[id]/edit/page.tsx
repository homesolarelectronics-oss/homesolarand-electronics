import { notFound, redirect } from "next/navigation";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import {
  PurchaseOrderEditor,
  type PurchaseOrderProductOption,
} from "@/components/admin/purchasing/PurchaseOrderEditor";
import { guardPage } from "@/lib/admin/page-guard";
import { connectToDatabase } from "@/lib/mongodb";
import { Product } from "@/models/Product";
import { PurchaseOrder } from "@/models/PurchaseOrder";
import { Supplier } from "@/models/Supplier";

export const metadata = { title: "Edit purchase order" };

export default async function EditPurchaseOrderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await guardPage("inventory:write");
  const { id } = await params;
  await connectToDatabase();

  const order = await PurchaseOrder.findById(id).lean();
  if (!order) notFound();
  if (order.status !== "ordered") redirect(`/admin/purchase-orders/${id}`);

  const [suppliers, products] = await Promise.all([
    Supplier.find({ active: { $ne: false } }).sort({ name: 1 }).select("name").lean(),
    Product.find({ publishStatus: { $ne: "archived" } })
      .sort({ name: 1 })
      .limit(500)
      .select("name sku costPrice stock supplier")
      .lean(),
  ]);

  const productOptions: PurchaseOrderProductOption[] = products.map((product) => ({
    id: String(product._id),
    name: product.name,
    sku: product.sku ?? "",
    costPrice: product.costPrice ?? null,
    stock: product.stock ?? 0,
    supplier: product.supplier ?? "",
  }));

  // Keep archived/removed products selectable so existing lines stay intact.
  for (const item of order.items) {
    if (!productOptions.some((option) => option.id === String(item.productId))) {
      productOptions.push({
        id: String(item.productId),
        name: item.name,
        sku: item.sku,
        costPrice: item.unitCost,
        stock: 0,
        supplier: "",
      });
    }
  }

  return (
    <>
      <PageHeader
        title={`Edit ${order.orderNumber}`}
        description="Update the lines or expected delivery date while the order is still open."
        breadcrumbs={[
          { label: "Catalog" },
          { label: "Purchase orders", href: "/admin/purchase-orders" },
          { label: order.orderNumber, href: `/admin/purchase-orders/${id}` },
          { label: "Edit" },
        ]}
      />
      <PageBody>
        <PurchaseOrderEditor
          initial={{
            id: String(order._id),
            orderNumber: order.orderNumber,
            supplierId: String(order.supplierId),
            expectedAt: order.expectedAt ? new Date(order.expectedAt).toISOString() : null,
            notes: order.notes ?? "",
            items: order.items.map((item) => ({
              productId: String(item.productId),
              quantity: item.quantity,
              unitCost: item.unitCost,
            })),
          }}
          suppliers={suppliers.map((supplier) => ({ id: String(supplier._id), name: supplier.name }))}
          products={productOptions}
        />
      </PageBody>
    </>
  );
}
