"use client";

import Image from "next/image";
import Link from "next/link";
import { Mail, MapPin, Phone, MailCheck, Shield, Factory } from "lucide-react";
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
    !link.href ||
    link.href === "#" ||
    link.href === "/terms" ||
    link.href === "/privacy";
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
  const socials = contact.socials;
  const whatsappNumber = normalizePhone(contact.whatsappNumber);
  const whatsappLink = whatsappNumber
    ? buildWhatsAppLink(whatsappNumber, `Hello ${brand.name}, I have a question.`)
    : null;

  return (
    <footer
      className="bg-[var(--footer-bg)] text-[var(--footer-text)] border-t"
    >
      <div className="container-page py-16 md:py-20">
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-[1.2fr_1fr_1fr]">
          {/* Brand & Contact */}
          <div className="md:col-span-1 lg:col-span-1">
            <div className="mb-8">
              <Link
                href="/"
                aria-label={brand.name}
                className="inline-flex rounded-md px-4 py-3 mb-6 bg-[var(--footer-card)]"
              >
                <Image
                  src={brand.logo}
                  alt={brand.name}
                  width={867}
                  height={177}
                  className="h-auto w-[180px] max-w-full sm:w-[220px] lg:w-[240px] object-contain"
                />
              </Link>

              <div className="space-y-4 text-[13px] leading-relaxed">
                <p className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--footer-muted)]" strokeWidth={1.7} />
                  <span>{contact.address}</span>
                </p>
                <p className="flex items-center gap-2">
                  <Phone className="h-4 w-4 shrink-0 text-[var(--footer-muted)]" strokeWidth={1.7} />
                  <a
                    href={`tel:${contact.primaryPhone.replace(/\s/g, "")}`}
                    className="transition-colors hover:text-[var(--footer-primary)]"
                  >
                    <strong>{contact.primaryPhone}</strong>
                  </a>
                </p>
                <p className="flex items-center gap-2">
                  <Mail className="h-4 w-4 shrink-0 text-[var(--footer-muted)]" strokeWidth={1.7} />
                  <a
                    href={`mailto:${contact.supportEmail}`}
                    className="transition-colors hover:text-[var(--footer-primary)]"
                  >
                    {contact.supportEmail}
                  </a>
                </p>
              </div>

              {/* Newsletter */}
              <div className="mt-6 max-w-sm">
                <h4 className="font-medium text-white mb-3">Subscribe for updates</h4>
                <p className="text-[11px] text-[var(--footer-muted)] mb-3">
                  Get the latest solar tips, product launches, and exclusive offers.
                </p>
                <form
                  className="flex flex-col sm:flex-row gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const input = e.target.querySelector('input') as HTMLInputElement;
                    if (input && input.value) {
                      input.value = "";
                      alert("Thank you for subscribing!");
                    }
                  }}
                >
                  <input
                    type="email"
                    placeholder="Enter your email"
                    className="flex-1 rounded-md px-4 py-2 border border-[var(--footer-border)] bg-[var(--footer-card)] text-[var(--footer-text)] focus:outline-none focus:ring-2 focus:ring-[var(--footer-primary)] focus:border-transparent"
                    required
                  />
                  <button
                    type="submit"
                    className="min-w-[140px] px-4 py-2 rounded-md bg-[var(--footer-primary)] text-white font-medium hover:bg-blue-600 transition-colors"
                  >
                    Subscribe
                  </button>
                </form>
              </div>
            </div>

            {/* Trust Badges */}
            <div className="mt-8 pt-8 border-t text-[11px]">
              <p className="text-[var(--footer-muted)] mb-4">Trusted by thousands</p>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <div
                    className="w-6 h-6 rounded-md flex items-center justify-center mb-2"
                    style={{
                      background: "var(--footer-badge-bg)",
                      color: "var(--footer-badge-fg)",
                    }}
                  >
                    <Shield className="w-3 h-3" />
                  </div>
                  <p className="text-center text-[var(--footer-muted)] line-clamp-2">
                    Order protection<br />
                    Stay protected at every stage, from payment to after-sales
                  </p>
                </div>
                <div>
                  <div
                    className="w-6 h-6 rounded-md flex items-center justify-center mb-2"
                    style={{
                      background: "var(--footer-badge-bg)",
                      color: "var(--footer-badge-fg)",
                    }}
                  >
                    <Factory className="w-3 h-3" />
                  </div>
                  <p className="text-center text-[var(--footer-muted)] line-clamp-2">
                    Factory-direct pricing<br />
                    Quality solar products at direct-from-factory prices
                  </p>
                </div>
                <div>
                  <div
                    className="w-6 h-6 rounded-md flex items-center justify-center mb-2"
                    style={{
                      background: "var(--footer-badge-bg)",
                      color: "var(--footer-badge-fg)",
                    }}
                  >
                    <MailCheck className="w-3 h-3" />
                  </div>
                  <p className="text-center text-[var(--footer-muted)] line-clamp-2">
                    Verified supplier<br />
                    Connect with manufacturers with verified production capabilities
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Footer Columns */}
          <div className="space-y-6">
            {footer.columns.map((column) => (
              <div key={column.title}>
                <h3 className="font-semibold text-[14px] uppercase tracking-wider text-[var(--footer-primary)] mb-4">
                  {column.title}
                </h3>
                <ul className="space-y-2">
                  {column.links.map((link) => (
                    <li key={link.label}>
                      <Link
                        href={footerHref(link)}
                        className="hover:text-[var(--footer-primary)] transition-colors"
                        aria-label={link.label}
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* Instagram & Quick Links */}
          <div className="space-y-6">
            <div>
              <h3 className="font-semibold text-[14px] uppercase tracking-wider text-[var(--footer-primary)] mb-4">
                {footer.instagram.title}
              </h3>
              <Link
                href={footer.instagram.href}
                className="relative overflow-hidden rounded-md mb-4"
                aria-label="Instagram"
              >
                <Image
                  src={footer.instagram.image}
                  alt="Solar Home System Instagram"
                  width={471}
                  height={225}
                  className="h-[180px] w-full object-cover transition-transform duration-300 hover:scale-[1.05]"
                />
              </Link>
              <p className="text-[11px] text-[var(--footer-muted)]">
                Follow us for solar tips and updates
              </p>
            </div>

            <div>
              <h3 className="font-semibold text-[14px] uppercase tracking-wider text-[var(--footer-primary)] mb-4">
                Quick links
              </h3>
              <ul className="space-y-2">
                <li>
                  <Link
                    href="/cart"
                    className="hover:text-[var(--footer-primary)] transition-colors"
                    aria-label="View cart"
                  >
                    Cart
                  </Link>
                </li>
                <li>
                  <Link
                    href="/checkout"
                    className="hover:text-[var(--footer-primary)] transition-colors"
                    aria-label="Checkout"
                  >
                    Checkout
                  </Link>
                </li>
                <li>
                  <Link
                    href="/orders"
                    className="hover:text-[var(--footer-primary)] transition-colors"
                    aria-label="My orders"
                  >
                    My orders
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom Section */}
        <div className="mt-12 pt-12 border-t text-center sm:text-left">
          <div className="mb-6">
            <p className="text-[11px] text-[var(--footer-muted)]">
              {footer.copyright}
            </p>
            <div className="mt-3 sm:justify-end">
              {socials.slice(0, 4).map((social) => (
                <a
                  key={`bottom-${social.platform}-${social.href}`}
                  href={social.href}
                  aria-label={social.label}
                  className="text-[var(--footer-muted)] hover:text-[var(--footer-primary)] transition-colors h-8 w-8 rounded-full flex items-center justify-center"
                >
                  <SocialIcon platform={social.platform} className="h-3.5 w-3.5" />
                </a>
              ))}
              <a
                href="/admin/login"
                title="Admin sign in"
                className="hidden sm:block inline-flex items-center justify-center px-4 py-2 text-[11px] font-medium text-[var(--footer-muted)] bg-white/10 rounded-md hover:bg-white/20 transition-colors"
              >
                Admin
              </a>
            </div>
          </div>

          <div className="mt-4 text-[11px] text-[var(--footer-muted)]">
            <a
              href="/privacy-policy"
              className="hover:text-[var(--footer-primary)] transition-colors"
            >
              Privacy policy
            </a>
            <span className="mx-2">·</span>
            <a
              href="/terms-and-conditions"
              className="hover:text-[var(--footer-primary)] transition-colors"
            >
              Terms & conditions
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}