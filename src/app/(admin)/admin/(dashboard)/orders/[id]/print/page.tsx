import { redirect } from "next/navigation";
import { guardPage } from "@/lib/admin/page-guard";

export const metadata = { title: "Print order" };

export default async function PrintOrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ document?: string }>;
}) {
  await guardPage("orders:read");
  const { id } = await params;
  const query = await searchParams;
  const documentType = query.document === "packing-slip" ? "packing-slip" : "invoice";
  redirect(`/admin/orders/${encodeURIComponent(id)}/pdf?document=${encodeURIComponent(documentType)}`);
}
