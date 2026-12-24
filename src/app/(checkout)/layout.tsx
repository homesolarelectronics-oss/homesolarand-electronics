import { CurrencyProvider } from "@/components/currency/CurrencyProvider";
import { getSetting } from "@/lib/admin/settings";
import { resolveStoreCurrency } from "@/lib/calculator";

export const metadata = {
  robots: { index: false, follow: false },
};

/**
 * Checkout sits outside the storefront shell: the page is an invoice-style
 * document with no site navigation, so the only way forward is the order form.
 */
export default async function CheckoutLayout({ children }: { children: React.ReactNode }) {
  const general = await getSetting("general");
  return (
    <CurrencyProvider
      storeCurrency={resolveStoreCurrency(general.currency)}
      currencyFormat={general.currencyFormat}
      currencySymbol={general.currencySymbol}
    >
      <main id="main-content" className="min-h-screen bg-[#eef1f5] print:bg-white">{children}</main>
    </CurrencyProvider>
  );
}
