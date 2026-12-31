import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { SupplierForm, type SupplierFormValues } from "@/components/admin/purchasing/SupplierForm";
import { guardPage } from "@/lib/admin/page-guard";

export const metadata = { title: "New supplier" };

export default async function NewSupplierPage() {
  await guardPage("inventory:write");
  const initial: SupplierFormValues = {
    name: "",
    contactName: "",
    phone: "",
    email: "",
    address: "",
    leadTimeDays: 14,
    notes: "",
    active: true,
  };

  return (
    <>
      <PageHeader
        title="New supplier"
        description="Save a vendor you order stock from."
        breadcrumbs={[
          { label: "Catalog" },
          { label: "Suppliers", href: "/admin/suppliers" },
          { label: "New" },
        ]}
      />
      <PageBody>
        <SupplierForm initial={initial} />
      </PageBody>
    </>
  );
}
