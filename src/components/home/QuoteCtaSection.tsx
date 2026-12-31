import Link from "next/link";
import { buildWhatsAppLink } from "@/lib/whatsapp-core";

function WhatsAppMark() {
  return (
    <svg
      viewBox="0 0 32 32"
      className="h-6 w-6 text-black"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M16 5.5C10.201 5.5 5.5 10.09 5.5 15.75C5.5 17.67 6.04 19.54 7.07 21.16L6 26.5L11.53 25.1C13.08 25.94 14.82 26.38 16.6 26.38H16.6C22.39 26.38 27.1 21.79 27.1 16.13C27.1 13.4 26.01 10.83 24.03 8.9C22.05 6.97 19.43 5.5 16 5.5Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M12.2 11.8L13.3 11.5L14.6 14.5L13.8 15.4C13.5 15.8 13.5 16.3 13.8 16.8C14.6 18.1 15.8 19.2 17.2 19.9C17.7 20.1 18.2 20 18.5 19.6L19.3 18.6L22.2 19.9L21.9 21.1C21.6 22.2 20.6 22.9 19.4 22.8C16.1 22.5 13.2 20.7 11.3 17.9C10.3 16.4 9.9 14.6 10.3 12.9C10.5 12.2 11.2 11.8 12.2 11.8Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function QuoteCtaSection({
  whatsappNumber,
  phone,
}: {
  whatsappNumber?: string;
  phone?: string;
}) {
  const number = whatsappNumber?.trim() || phone?.trim() || "";
  const whatsappHref = number
    ? buildWhatsAppLink(number, "Hello, I need help choosing the right solar products.")
    : null;

  return (
    <section aria-label="Get help choosing products" className="py-8 sm:py-10">
      <div className="container-page">
        <div className="rounded-2xl border border-line bg-white p-6 shadow-[0_4px_14px_rgba(16,24,40,0.04)] sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-[720px]">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-ink">
                Need help?
              </p>
              <h2 className="mt-2 text-[28px] font-semibold tracking-[-0.02em] text-navy sm:text-[34px]">
                Not sure what to buy?
              </h2>
              <p className="mt-3 text-[16px] leading-7 text-muted">
                Tell us what you need for your home, business, or project. We’ll help you choose the right solar system or electronics.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row lg:shrink-0">
              {whatsappHref ? (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-12 items-center justify-center gap-3 rounded-[8px] bg-[#25D366] px-6 text-[14px] font-semibold text-navy transition-colors hover:bg-[#1fb85a]"
                >
                  <WhatsAppMark />
                  Chat on WhatsApp
                </a>
              ) : null}
              <Link
                href="/contact"
                className="inline-flex h-12 items-center justify-center rounded-[8px] border border-line bg-white px-6 text-[14px] font-semibold text-navy transition-colors hover:border-navy/20 hover:bg-soft"
              >
                Get a quote
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
