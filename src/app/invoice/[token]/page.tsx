import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getInvoiceByOrderToken, getInvoiceByToken, toInvoiceSnapshot } from "@/lib/invoices";
import { getSetting } from "@/lib/admin/settings";
import { currencyDecimals } from "@/lib/money";

export const instant = false;

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  await connection();
  const { token } = await params;
  const invoice = (await getInvoiceByToken(token)) ?? (await getInvoiceByOrderToken(token));
  const title = invoice ? `Invoice ${String(invoice.invoiceNumber ?? "")}` : "Invoice";
  return { title, robots: { index: false, follow: false } };
}

function formatMoney(value: number, symbol: string, decimals: number): string {
  const amount = value.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return `${symbol}${amount}`;
}

export default async function InvoicePage({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const invoice = (await getInvoiceByToken(token)) ?? (await getInvoiceByOrderToken(token));
  if (!invoice) notFound();

  const snapshot = toInvoiceSnapshot(invoice);
  const general = await getSetting("general");
  const currencySymbol = general.currencySymbol || "FRw";
  const decimals = currencyDecimals(general.currency);

  return (
    <div className="min-h-screen bg-[#eef1f5] py-6 sm:py-10 print:bg-white print:py-0">
      <div className="mx-auto w-full max-w-[1020px] px-4 sm:px-6 print:max-w-none print:p-0">
        <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-2 text-[11px] text-muted print:hidden">
          <Link href="/" className="transition-colors hover:text-ink">
            Home
          </Link>
          <span aria-hidden="true">/</span>
          <span className="text-ink">Invoice {String(invoice.invoiceNumber ?? "")}</span>
        </nav>

        <article className="border border-line bg-white p-6 shadow-[0_18px_50px_-32px_rgba(11,31,58,0.35)] sm:p-10 print:border-0 print:p-0 print:shadow-none">
          <header className="flex flex-col gap-5 border-b border-line pb-6 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-4">
              {snapshot.seller.logo ? (
                <Image
                  src={snapshot.seller.logo}
                  alt={snapshot.seller.businessName || "Store logo"}
                  width={160}
                  height={64}
                  sizes="160px"
                  className="h-16 w-auto max-w-[160px] object-contain"
                />
              ) : null}
              <div className="min-w-0">
                <p className="text-[19px] font-semibold tracking-[-0.02em] text-navy">
                  {snapshot.seller.businessName || "Invoice"}
                </p>
                {snapshot.seller.address ? (
                  <p className="mt-1 text-[11px] leading-5 text-muted">{snapshot.seller.address}</p>
                ) : null}
                {snapshot.seller.phone || snapshot.seller.email ? (
                  <p className="text-[11px] leading-5 text-muted">
                    {[snapshot.seller.phone, snapshot.seller.email].filter(Boolean).join(" · ")}
                  </p>
                ) : null}
                {snapshot.seller.tin ? (
                  <p className="text-[11px] leading-5 text-muted">TIN: {snapshot.seller.tin}</p>
                ) : null}
              </div>
            </div>
            <div className="sm:text-right">
              <h1 className="text-[24px] font-semibold uppercase tracking-[0.18em] text-navy">Invoice</h1>
              <p className="mt-2 text-[12px] text-ink">{String(invoice.invoiceNumber ?? "")}</p>
              <p className="text-[11px] leading-5 text-muted">
                Order {String(invoice.orderNumber ?? "")}
              </p>
              <p className="text-[11px] leading-5 text-muted">
                Issued{" "}
                {invoice.issuedAt
                  ? new Date(String(invoice.issuedAt)).toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })
                  : "recently"}
              </p>
            </div>
          </header>

          <div className="mt-6 flex justify-end print:hidden">
            <a
              href={`/invoice/${token}/pdf`}
              className="inline-flex h-11 items-center justify-center rounded-[4px] bg-navy px-6 text-[11px] font-semibold uppercase tracking-[0.14em] text-white transition-colors hover:bg-brand-deep"
            >
              Download PDF
            </a>
          </div>

          <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
            <div className="space-y-6">
              <section className="border border-line bg-tile p-5 sm:p-6">
                <div className="grid gap-6 md:grid-cols-2">
                  <div>
                    <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Billed to</h2>
                    <p className="font-medium text-ink">{snapshot.customer.name}</p>
                    {snapshot.customer.email ? <p className="text-[12px] text-muted">{snapshot.customer.email}</p> : null}
                    {snapshot.customer.phone ? <p className="text-[12px] text-muted">{snapshot.customer.phone}</p> : null}
                  </div>
                  <div>
                    <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Deliver to</h2>
                    <p className="font-medium text-ink">{snapshot.delivery.line1}</p>
                    <p className="text-[12px] text-muted">
                      {[snapshot.delivery.sector, snapshot.delivery.district, snapshot.delivery.city].filter(Boolean).join(", ")}
                    </p>
                    {snapshot.delivery.landmark ? <p className="text-[12px] text-muted">{snapshot.delivery.landmark}</p> : null}
                  </div>
                </div>
              </section>

              <section className="border border-line">
                <div className="border-b border-line px-5 py-4">
                  <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Items</h2>
                </div>
                <div className="overflow-hidden">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-tile text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                        <th className="p-4 text-left">Item</th>
                        <th className="p-4 text-center">Qty</th>
                        <th className="p-4 text-right">Unit price</th>
                        <th className="p-4 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {snapshot.items.map((item, index) => (
                        <tr key={`${item.productId}-${index}`}>
                          <td className="p-4">
                            <p className="font-medium text-ink">{item.name}</p>
                            {item.variantSku ? <p className="text-[12px] text-muted">{item.variantSku}</p> : null}
                            {item.options.length ? <p className="text-[12px] text-muted">{item.options.join(", ")}</p> : null}
                          </td>
                          <td className="p-4 text-center font-medium text-ink">{item.quantity}</td>
                          <td className="p-4 text-right font-medium text-ink">{formatMoney(item.unitPrice, currencySymbol, decimals)}</td>
                          <td className="p-4 text-right font-medium text-ink">{formatMoney(item.lineTotal, currencySymbol, decimals)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>

            <aside className="space-y-6">
              <section className="border border-line bg-tile/60 p-5">
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-navy">Totals</h2>
                <div className="mt-4 space-y-2 text-[12px]">
                  <div className="flex justify-between">
                    <span className="text-muted">Subtotal</span>
                    <span className="font-medium text-ink">{formatMoney(snapshot.totals.subtotal, currencySymbol, decimals)}</span>
                  </div>
                  {snapshot.totals.campaignDiscount > 0 ? (
                    <div className="flex justify-between text-success">
                      <span>Campaign discount</span>
                      <span>-{formatMoney(snapshot.totals.campaignDiscount, currencySymbol, decimals)}</span>
                    </div>
                  ) : null}
                  {snapshot.totals.couponDiscount > 0 ? (
                    <div className="flex justify-between text-success">
                      <span>Coupon discount</span>
                      <span>-{formatMoney(snapshot.totals.couponDiscount, currencySymbol, decimals)}</span>
                    </div>
                  ) : null}
                  <div className="flex justify-between">
                    <span className="text-muted">Delivery fee</span>
                    <span className="font-medium text-ink">{formatMoney(snapshot.totals.deliveryFee, currencySymbol, decimals)}</span>
                  </div>
                  {snapshot.totals.tax > 0 ? (
                    <div className="flex justify-between">
                      <span className="text-muted">
                        VAT added ({snapshot.totals.taxRate || 18}%)
                      </span>
                      <span className="font-medium text-ink">
                        {formatMoney(snapshot.totals.tax, currencySymbol, decimals)}
                      </span>
                    </div>
                  ) : null}
                  <div className="flex justify-between border-t border-line pt-2">
                    <span className="text-[15px] font-semibold text-ink">Total</span>
                    <span className="text-[15px] font-semibold text-ink">{formatMoney(snapshot.totals.total, currencySymbol, decimals)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted">Amount due</span>
                    <span className="font-medium text-ink">{formatMoney(snapshot.totals.amountDue, currencySymbol, decimals)}</span>
                  </div>
                </div>
              </section>

              <section className="border border-line bg-white p-5">
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-navy">Payment</h2>
                <p className="mt-2 text-[12px] capitalize text-muted">{snapshot.payment.method || "Not set"}</p>
                <p className="mt-1 text-[12px] capitalize text-muted">{snapshot.payment.status}</p>
                {snapshot.totals.amountDue > 0 ? <p className="mt-2 text-[12px] text-ink">Due on delivery.</p> : null}
              </section>
            </aside>
          </div>
        </article>
      </div>
    </div>
  );
}
