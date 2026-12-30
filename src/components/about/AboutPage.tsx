import Link from "next/link";
import { sanitizeRichText } from "@/lib/sanitize";
import { buildWhatsAppLink, normalizePhone } from "@/lib/whatsapp";
import type { ContactSettings } from "@/lib/admin/settings-defaults";
import type { StorePage } from "@/types";

type AboutPageProps = {
  page: StorePage;
  contact: ContactSettings;
  brand: { name: string; logo: string };
};

const PRODUCT_RANGES = [
  {
    title: "Solar systems & components",
    copy: "Panels, inverters, batteries, charge controllers, lighting, water-heating systems and installation accessories.",
    href: "/category/solar-system",
  },
  {
    title: "Electronic spare parts",
    copy: "Resistors, capacitors, transistors, integrated circuits, diodes, sensors and modules for repairs and prototyping.",
    href: "/category/electronics",
  },
  {
    title: "Embedded systems",
    copy: "Microcontrollers, Arduino and ESP32 development boards, displays, motor drivers and prototyping parts.",
    href: "/category/microcontrollers-boards",
  },
  {
    title: "IoT components",
    copy: "Wi-Fi, Bluetooth, GSM/GPRS and 4G modules, sensors and connecting parts for connected devices.",
    href: "/category/sensors-modules",
  },
];

const PROSE_CLASS =
  "rich-text [&_p]:mb-4! [&_p]:text-[15.5px]! [&_p]:leading-[1.75]! [&_p]:text-muted! " +
  "[&_p:first-child]:text-[17px]! [&_p:first-child]:leading-[1.7]! [&_p:first-child]:text-ink! " +
  "[&_p:last-child]:mb-0! " +
  "[&_h2]:mt-9! [&_h2]:mb-3! [&_h2]:border-t! [&_h2]:border-line! [&_h2]:pt-7! " +
  "[&_h2]:text-[19px]! [&_h2]:font-semibold! [&_h2]:leading-[1.3]! [&_h2]:tracking-[-0.01em]! [&_h2]:text-navy! " +
  "[&_h2:first-child]:mt-0! [&_h2:first-child]:border-t-0! [&_h2:first-child]:pt-0! " +
  "[&_ul]:mb-4! [&_ul]:list-disc! [&_ul]:pl-5! [&_li]:mb-1! [&_li]:text-[15px]! [&_li]:leading-7! [&_li]:text-muted!";

export function AboutPage({ page, contact, brand }: AboutPageProps) {
  const whatsappNumber = normalizePhone(contact.whatsappNumber || contact.primaryPhone);
  const whatsappLink = whatsappNumber
    ? buildWhatsAppLink(whatsappNumber, `Hello ${brand.name}, I have a question.`)
    : null;
  const phoneHref = `tel:${contact.primaryPhone.replace(/\s/g, "")}`;

  return (
    <div className="bg-white">
      {/* Top breadcrumb bar only — the storefront navbar is hidden on this page. */}
      <div className="border-b border-line bg-white">
        <div className="container-page">
          <div className="mx-auto flex h-12 max-w-[1120px] items-center">
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[12px] text-muted">
              <Link href="/" className="hover:text-navy">
                Home
              </Link>
              <span aria-hidden="true" className="text-line">
                /
              </span>
              <span className="text-ink">{page.title || "About Us"}</span>
            </nav>
          </div>
        </div>
      </div>

      <div className="container-page">
        <div className="mx-auto max-w-[1120px] pb-16 pt-10 lg:pb-24 lg:pt-14">
          <header className="max-w-[760px]">
            <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-muted">
              Kigali, Rwanda
            </p>
            <h1 className="mt-2 text-[32px]! font-semibold! leading-[1.15]! tracking-[-0.025em]! text-navy sm:text-[38px]!">
              About {brand.name}
            </h1>
            <p className="mt-4 text-[16px]! leading-7! text-muted!">{page.excerpt}</p>
          </header>

          <div className="mt-10 grid gap-10 border-t border-line pt-10 lg:grid-cols-[minmax(0,1fr)_270px] lg:gap-16">
            <div className="max-w-[680px]">
              <div
                className={PROSE_CLASS}
                dangerouslySetInnerHTML={{ __html: sanitizeRichText(page.content) }}
              />

              {page.faqs.length > 0 ? (
                <section className="mt-10" aria-labelledby="about-faq-heading">
                  <h2
                    id="about-faq-heading"
                    className="border-t border-line pt-7 text-[19px]! font-semibold! leading-[1.3]! tracking-[-0.01em]! text-navy"
                  >
                    Frequently asked questions
                  </h2>
                  <dl className="mt-5 space-y-5">
                    {page.faqs.map((faq) => (
                      <div key={faq.question}>
                        <dt className="text-[14px] font-semibold text-navy">{faq.question}</dt>
                        <dd className="mt-1.5 text-[14px]! leading-6! text-muted!">{faq.answer}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ) : null}
            </div>

            <aside className="space-y-7 text-[13px] leading-6 lg:border-l lg:border-line lg:pl-8">
              <section>
                <h2 className="text-[13px]! font-semibold! text-navy!">Contact</h2>
                <div className="mt-3 space-y-2.5 text-muted">
                  <p className="text-[13px]! leading-6! text-muted!">
                    <span className="block text-[11px] uppercase tracking-[0.06em] text-muted">
                      Phone
                    </span>
                    <a href={phoneHref} className="text-ink hover:text-brand">
                      <strong>{contact.primaryPhone}</strong>
                    </a>
                  </p>
                  {whatsappLink ? (
                    <p className="text-[13px]! leading-6! text-muted!">
                      <span className="block text-[11px] uppercase tracking-[0.06em] text-muted">
                        WhatsApp
                      </span>
                      <a
                        href={whatsappLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-ink hover:text-brand"
                      >
                        <strong>{contact.primaryPhone}</strong>
                      </a>
                    </p>
                  ) : null}
                  <p className="text-[13px]! leading-6! text-muted!">
                    <span className="block text-[11px] uppercase tracking-[0.06em] text-muted">
                      Email
                    </span>
                    <a href={`mailto:${contact.supportEmail}`} className="break-all text-ink hover:text-brand">
                      {contact.supportEmail}
                    </a>
                  </p>
                  <p className="text-[13px]! leading-6! text-muted!">
                    <span className="block text-[11px] uppercase tracking-[0.06em] text-muted">
                      Address
                    </span>
                    <span className="text-ink">{contact.address}</span>
                  </p>
                  {contact.workingHours ? (
                    <p className="text-[13px]! leading-6! text-muted!">
                      <span className="block text-[11px] uppercase tracking-[0.06em] text-muted">
                        Hours
                      </span>
                      <span className="text-ink">{contact.workingHours}</span>
                    </p>
                  ) : null}
                </div>
              </section>

              <section className="border-t border-line pt-6">
                <h2 className="text-[13px]! font-semibold! text-navy!">Shop</h2>
                <ul className="mt-3 space-y-2">
                  {[
                    { label: "Solar system", href: "/category/solar-system" },
                    { label: "Electronics", href: "/category/electronics" },
                    { label: "Microcontrollers & boards", href: "/category/microcontrollers-boards" },
                    { label: "Sensors & modules", href: "/category/sensors-modules" },
                    { label: "All categories", href: "/categories" },
                  ].map((item) => (
                    <li key={item.href}>
                      <Link href={item.href} className="text-ink underline-offset-4 hover:text-brand hover:underline">
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="border-t border-line pt-6">
                <h2 className="text-[13px]! font-semibold! text-navy!">Delivery</h2>
                <p className="mt-3 text-[13px]! leading-6! text-muted!">
                  We deliver across Rwanda. Delivery fees and timing are confirmed once your order is
                  received.
                </p>
              </section>
            </aside>
          </div>
        </div>
      </div>

      <section className="border-y border-line bg-[#f8fafc] py-14 lg:py-16">
        <div className="container-page">
          <div className="mx-auto max-w-[1120px]">
            <h2 className="text-[24px]! font-semibold! leading-[1.2]! tracking-[-0.02em]! text-navy">
              Product range
            </h2>
            <p className="mt-2 max-w-[620px] text-[14px]! leading-6! text-muted!">
              Solar equipment, electronic spare parts, embedded systems and IoT components held under
              one catalogue.
            </p>

            <div className="mt-8 border-t border-line">
              {PRODUCT_RANGES.map((range) => (
                <div
                  key={range.title}
                  className="grid gap-2 border-b border-line py-5 md:grid-cols-[230px_minmax(0,1fr)_110px] md:items-start md:gap-8"
                >
                  <h3 className="text-[15px]! font-semibold! leading-6! text-navy!">{range.title}</h3>
                  <p className="text-[14px]! leading-6! text-muted!">{range.copy}</p>
                  <Link
                    href={range.href}
                    className="text-[13px] font-medium text-brand underline-offset-4 hover:underline md:text-right"
                  >
                    View products
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="container-page">
        <div className="mx-auto flex max-w-[1120px] flex-col gap-6 py-12 sm:flex-row sm:items-center sm:justify-between lg:py-14">
          <div>
            <h2 className="text-[22px]! font-semibold! leading-[1.25]! tracking-[-0.02em]! text-navy">
              Need help with a product?
            </h2>
            <p className="mt-2 max-w-[600px] text-[14px]! leading-6! text-muted!">
              Send us the model, specification or a photo of the part and we will check availability
              and compatibility before you order.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <Link
              href="/contact"
              className="inline-flex h-11 items-center justify-center rounded-[4px] bg-navy px-5 text-[13px] font-semibold text-white hover:bg-navy-deep"
            >
              Contact us
            </Link>
            {whatsappLink ? (
              <a
                href={whatsappLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center justify-center rounded-[4px] border border-line bg-white px-5 text-[13px] font-semibold text-navy hover:border-navy/30"
              >
                Message on WhatsApp
              </a>
            ) : null}
          </div>
        </div>
      </section>
    </div>
  );
}
