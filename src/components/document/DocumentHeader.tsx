import Image from "next/image";

export type DocumentSeller = {
  businessName: string;
  logo: string;
  address: string;
  phone: string;
  email: string;
  tin: string;
};

type DocumentHeaderProps = {
  seller: DocumentSeller;
  title: string;
  subtitle?: string;
  note?: string;
};

/**
 * Shared invoice-style letterhead for the cart and checkout document pages.
 * Keeps the seller identity and document title consistent outside the storefront
 * navbar/footer shell.
 */
export function DocumentHeader({ seller, title, subtitle, note }: DocumentHeaderProps) {
  return (
    <header className="flex flex-col gap-5 border-b border-line pb-6 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex items-start gap-4">
        {seller.logo ? (
          <Image
            src={seller.logo}
            alt={seller.businessName || "Store logo"}
            width={160}
            height={64}
            sizes="160px"
            className="h-16 w-auto max-w-[160px] object-contain"
          />
        ) : null}
        <div className="min-w-0">
          <p className="text-[19px] font-semibold tracking-[-0.02em] text-navy">
            {seller.businessName || "Document"}
          </p>
          {seller.address ? (
            <p className="mt-1 text-[11px] leading-5 text-muted">{seller.address}</p>
          ) : null}
          {seller.phone || seller.email ? (
            <p className="text-[11px] leading-5 text-muted">
              {[seller.phone, seller.email].filter(Boolean).join(" · ")}
            </p>
          ) : null}
          {seller.tin ? (
            <p className="text-[11px] leading-5 text-muted">TIN: {seller.tin}</p>
          ) : null}
        </div>
      </div>
      <div className="sm:text-right">
        <p className="text-[24px] font-semibold uppercase tracking-[0.18em] text-navy">{title}</p>
        {subtitle ? (
          <p className="mt-1 text-[11px] font-medium uppercase tracking-[0.14em] text-muted">
            {subtitle}
          </p>
        ) : null}
        {note ? (
          <p className="mt-1 text-[11px] leading-5 text-muted sm:ml-auto sm:max-w-[260px]">
            {note}
          </p>
        ) : null}
      </div>
    </header>
  );
}
