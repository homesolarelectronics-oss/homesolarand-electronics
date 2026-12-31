import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { CheckoutView } from "@/components/checkout/CheckoutView";
import { getSetting } from "@/lib/admin/settings";
import { getCustomerSession } from "@/lib/auth/customer";
import { getDeliveryLocations } from "@/lib/locations";
import { readSessionId } from "@/lib/session";
import { loadCartQuote } from "@/lib/store";
import { getWhatsAppNumber } from "@/lib/whatsapp";
import { enabledCheckoutPaymentMethods } from "@/lib/payment-methods";

export const instant = false;

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false, follow: false },
};

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ buy?: string; product?: string; variant?: string }>;
}) {
  const params = await searchParams;
  // The cart quote reads campaign pricing, which stamps `new Date()` onto the
  // render. That value is unstable across renders, so the route has to be
  // rendered per request rather than as a static shell.
  await connection();
  const sessionId = await readSessionId();
  if (!sessionId) redirect("/cart");

  const [cart, contact, whatsappOrder, locations, customer, whatsappNumber, invoices, general, shipping] =
    await Promise.all([
      loadCartQuote(sessionId),
      getSetting("contact"),
      getSetting("whatsappOrder"),
      getDeliveryLocations(),
      getCustomerSession(),
      getWhatsAppNumber(),
      getSetting("invoices"),
      getSetting("general"),
      getSetting("shipping"),
    ]);

  // Buy Now hands off with ?buy=1&product=…&variant=…
  const buyProductId = params?.buy === "1" ? params.product ?? null : null;
  const buyVariantSku = buyProductId ? params.variant ?? null : null;

  if (!cart.items.length) redirect("/cart");
  if (cart.hasUnavailable || cart.hasStockIssue) redirect("/cart");

  const seller = {
    businessName: invoices.business.businessName || general.storeName,
    logo: invoices.business.logo || general.logo,
    address: invoices.business.address || contact.address,
    phone: invoices.business.phone || contact.primaryPhone,
    email: invoices.business.email || contact.supportEmail,
    tin: invoices.business.tin,
  };

  return (
    <div className="mx-auto w-full max-w-[1020px] px-4 py-6 sm:px-6 sm:py-10 print:max-w-none print:p-0">
      <div className="mb-4 flex items-center justify-between print:hidden">
        <Link
          href="/cart"
          className="text-[11px] text-muted underline underline-offset-2 transition-colors hover:text-ink"
        >
          ← Back to cart
        </Link>
        <span className="text-[11px] text-muted">Checkout · Invoice preview</span>
      </div>
      <CheckoutView
        initialCart={cart}
        buyProductId={buyProductId}
        buyVariantSku={buyVariantSku}
        locations={locations}
        customer={
          customer
            ? { name: customer.name, email: customer.email, phone: customer.phone }
            : null
        }
        orderingAvailable={Boolean(whatsappNumber)}
        helperText={whatsappOrder.checkoutHelperText}
        paymentOptions={enabledCheckoutPaymentMethods(shipping.payments)}
        supportEmail={contact.supportEmail}
        supportPhone={contact.primaryPhone}
        seller={seller}
      />
    </div>
  );
}
