import Link from "next/link";
import { connection } from "next/server";
import { CartView } from "@/components/cart/CartView";
import { getSetting } from "@/lib/admin/settings";
import { readSessionId } from "@/lib/session";
import { getCart } from "@/lib/store";
import { getWhatsAppNumber } from "@/lib/whatsapp";
import type { CartResponse } from "@/types";

export const instant = false;

export const metadata = {
  title: "Your cart",
  robots: { index: false, follow: false },
};

const emptyCart: CartResponse = {
  items: [],
  count: 0,
  subtotal: 0,
  campaignDiscount: 0,
  couponDiscount: 0,
  shipping: 0,
  tax: 0,
  taxRate: 0,
  taxAdded: false,
  total: 0,
  freeShipping: false,
  shippingPending: true,
  coupon: null,
};

export default async function CartPage() {
  // The cart quote reads campaign pricing, which stamps `new Date()` onto the
  // render. That value is unstable across renders, so the route has to be
  // rendered per request rather than as a static shell.
  await connection();
  const sessionId = await readSessionId();
  const [initialCart, contact, whatsappOrder, whatsappNumber, invoices, general] =
    await Promise.all([
      sessionId ? getCart(sessionId) : Promise.resolve(emptyCart),
      getSetting("contact"),
      getSetting("whatsappOrder"),
      getWhatsAppNumber(),
      getSetting("invoices"),
      getSetting("general"),
    ]);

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
          href="/"
          className="text-[11px] text-muted underline underline-offset-2 transition-colors hover:text-ink"
        >
          ← Continue shopping
        </Link>
        <span className="text-[11px] text-muted">Cart · Order review</span>
      </div>
      <CartView
        initialCart={initialCart}
        orderingAvailable={Boolean(whatsappNumber)}
        helperText={whatsappOrder.cartHelperText}
        supportEmail={contact.supportEmail}
        supportPhone={contact.primaryPhone}
        seller={seller}
      />
    </div>
  );
}
