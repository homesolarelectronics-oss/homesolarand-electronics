'use client';

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Mail, MapPin, Phone } from "lucide-react";
import { SocialIcon } from "@/components/ui/SocialIcon";
import type { ContactSettings } from "@/lib/admin/settings-defaults";
import { buildWhatsAppLink, normalizePhone } from "@/lib/whatsapp-core";
import type { SiteContentData } from "@/types";

const KNOWN_LINK_HREFS: Record<string, string> = {
  "about us": "/about-us",
  faqs: "/faq",
  "contact us": "/contact",
  "shipping & delivery": "/shipping-and-delivery",
  "shipping and delivery": "/shipping-and-delivery",
  "returns & refunds": "/returns-and-refunds",
  "returns and refunds": "/returns-and-refunds",
  warranty: "/warranty",
  "terms & conditions": "/terms-and-conditions",
  "terms and conditions": "/terms-and-conditions",
  "privacy policy": "/privacy-policy",
};

function footerHref(link: { label: string; href: string }) {
  const canonical = KNOWN_LINK_HREFS[link.label.trim().toLowerCase()];
  const legacyHref =
    !link.href || link.href === "#" || link.href === "/terms" || link.href === "/privacy";
  if (canonical && legacyHref) return canonical;
  return link.href || "#";
}

export function Footer({
  content,
  contact,
  brand,
}: {
  content: SiteContentData;
  contact: ContactSettings;
  brand: { name: string; logo: string };
}) {
  const { footer } = content;
  const socials = contact.socials.filter((social) => social.href?.trim());
  const whatsappNumber = normalizePhone(contact.whatsappNumber);
  const whatsappLink = whatsappNumber
    ? buildWhatsAppLink(whatsappNumber, `Hello ${brand.name}, I need help with a product.`)
    : null;
  const columns = footer.columns.filter((column) => column.links.length > 0).slice(0, 2);

  return (
    <footer className="border-t border-[#E8EBF0] bg-white text-[#1F2937]">
      <div className="container-page py-10 sm:py-12">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-14">
          <div className="max-w-[340px]">
            <Link href="/" aria-label={brand.name} className="inline-flex">
              <Image
                src={brand.logo}
                alt={brand.name}
                width={867}
                height={177}
                className="h-auto w-[168px] sm:w-[184px]"
              />
            </Link>

            <div className="mt-6 space-y-2.5 text-[14px] leading-6 text-[#5B6472]">
              {contact.address ? (
                <p className="flex items-start gap-2.5">
                  <MapPin className="mt-1 h-4 w-4 shrink-0 text-[#1D4ED8]" strokeWidth={1.7} aria-hidden="true" />
                  <span>{contact.address}</span>
                </p>
              ) : null}
              {contact.primaryPhone ? (
                <p className="flex items-center gap-2.5">
                  <Phone className="h-4 w-4 shrink-0 text-[#1D4ED8]" strokeWidth={1.7} aria-hidden="true" />
                  <a href={`tel:${contact.primaryPhone.replace(/\s/g, "")}`} className="text-[#111827] transition-colors hover:text-[#1D4ED8]">
                    {contact.primaryPhone}
                  </a>
                </p>
              ) : null}
              {contact.supportEmail ? (
                <p className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 shrink-0 text-[#1D4ED8]" strokeWidth={1.7} aria-hidden="true" />
                  <a href={`mailto:${contact.supportEmail}`} className="break-all transition-colors hover:text-[#1D4ED8]">
                    {contact.supportEmail}
                  </a>
                </p>
              ) : null}
            </div>

            {socials.length > 0 ? (
              <div className="mt-5 flex items-center gap-3">
                {socials.map((social) => (
                  <a
                    key={`${social.platform}-${social.href}`}
                    href={social.href}
                    aria-label={social.label}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#DCE3EE] text-[#334155] transition-colors hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
                  >
                    <SocialIcon platform={social.platform} className="h-4 w-4" />
                  </a>
                ))}
              </div>
            ) : null}

            <Link
              href="/tools/solar-calculator"
              className="mt-5 inline-flex items-center gap-2 text-[14px] font-medium text-[#1D4ED8] transition-colors hover:text-[#1E40AF]"
            >
              Solar calculator
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid gap-8 sm:grid-cols-2 xl:grid-cols-[minmax(0,0.7fr)_minmax(0,0.7fr)_minmax(0,1fr)] xl:gap-10">
            {columns.map((column) => (
              <div key={column.title}>
                <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#111827]">
                  {column.title}
                </p>
                <ul className="mt-4 space-y-2.5">
                  {column.links.map((link) => (
                    <li key={link.label}>
                      <Link
                        href={footerHref(link)}
                        className="text-[14px] leading-6 text-[#5B6472] transition-colors hover:text-[#1D4ED8]"
                        aria-label={link.label}
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}

            <div>
              <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#111827]">
                Newsletter
              </p>
              <p className="mt-4 max-w-[280px] text-[14px] leading-6 text-[#5B6472]">
                Occasional product updates and offers. No noise.
              </p>
              <form
                className="mt-4 flex max-w-[320px] items-center gap-2 border-b border-[#CBD5E1] pb-2 focus-within:border-[#1D4ED8]"
                onSubmit={(e) => {
                  e.preventDefault();
                  const input = e.currentTarget.elements.namedItem("email") as HTMLInputElement | null;
                  if (input?.value) {
                    input.value = "";
                    window.alert("Thank you for subscribing.");
                  }
                }}
              >
                <label className="sr-only" htmlFor="footer-email">Email address</label>
                <input
                  id="footer-email"
                  name="email"
                  type="email"
                  placeholder="Email address"
                  className="min-w-0 flex-1 bg-transparent text-[14px] text-[#111827] outline-none placeholder:text-[#94A3B8]"
                  required
                />
                <button
                  type="submit"
                  aria-label="Subscribe"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#1D4ED8] transition-colors hover:bg-[#EFF6FF]"
                >
                  <ArrowUpRight className="h-4 w-4" />
                </button>
              </form>

              {whatsappLink ? (
                <a
                  href={whatsappLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex items-center gap-1.5 text-[14px] text-[#111827] underline decoration-[#CBD5E1] underline-offset-4 transition-colors hover:text-[#1D4ED8] hover:decoration-[#1D4ED8]"
                >
                  WhatsApp us
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              ) : null}
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-[#E8EBF0] pt-5 text-[13px] text-[#6B7280] sm:flex-row sm:items-center sm:justify-between">
          <p>{footer.copyright}</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Link href="/privacy-policy" className="transition-colors hover:text-[#111827]">Privacy</Link>
            <Link href="/terms-and-conditions" className="transition-colors hover:text-[#111827]">Terms</Link>
            <Link href="/contact" className="transition-colors hover:text-[#111827]">Contact</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
