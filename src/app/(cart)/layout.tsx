import { CurrencyProvider } from "@/components/currency/CurrencyProvider";
import { getSetting } from "@/lib/admin/settings";
import { resolveStoreCurrency } from "@/lib/calculator";

export const metadata = {
  robots: { index: false, follow: false },
};

/**
 * Cart sits outside the storefront shell alongside checkout: a clean document
 * page with no site navigation or footer.
 */
export default async function CartLayout({ children }: { children: React.ReactNode }) {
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
