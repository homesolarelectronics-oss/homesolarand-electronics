import Image from "next/image";
import type { TrustBadge } from "@/types";

/**
 * Brand + trust band shown just before Explore Products. The first row
 * centres the storefront logo; the second row carries the three supplier
 * assurances (verified supplier, order protection, factory-direct pricing)
 * in the same vertical-divider layout as the marketplace reference.
 */
export function TrustSection({
  logo,
  brandName,
  badges,
}: {
  logo?: string | null;
  brandName: string;
  badges: TrustBadge[];
}) {
  const items = badges.slice(0, 4);
  const gridClass =
    items.length >= 4
      ? "lg:grid-cols-2 xl:grid-cols-4"
      : items.length === 3
        ? "lg:grid-cols-3"
        : items.length === 2
          ? "lg:grid-cols-2"
          : "grid-cols-1";

  return (
    <section
      aria-label="Why shop with us"
      className="bg-[linear-gradient(180deg,rgb(255,246,255)_0%,rgb(255,255,255)_24%,rgb(255,255,255)_100%)] pb-14 pt-14 sm:pb-16 sm:pt-16 lg:pb-20 lg:pt-20 xl:pb-24 xl:pt-24"
    >
      <div className="container-page">
        <div className="flex justify-center">
          <Image
            src={logo || "/logo/logoo.png"}
            alt={brandName}
            width={867}
            height={177}
            className="h-[56px] w-auto sm:h-[68px] lg:h-[80px] xl:h-[88px]"
          />
        </div>

        {items.length > 0 ? (
          <div
            className={`mt-9 grid grid-cols-1 gap-6 sm:mt-11 sm:gap-7 lg:mt-12 lg:gap-0 lg:divide-x lg:divide-[#e1e1e1] xl:mt-14 ${gridClass}`}
          >
            {items.map((badge, index) => (
              <div
                key={`${badge.title}-${index}`}
                className={`flex items-start gap-4 sm:gap-5 lg:items-center lg:gap-4 lg:px-4 xl:gap-5 xl:px-7 2xl:px-8 ${
                  index === 0 ? "lg:pl-0" : ""
                } ${index === items.length - 1 ? "lg:pr-0" : ""}`}
              >
                <span className="block h-[46px] w-[46px] shrink-0 sm:h-[50px] sm:w-[50px] lg:h-[52px] lg:w-[52px] xl:h-[58px] xl:w-[58px] 2xl:h-[60px] 2xl:w-[60px]">
                  <TrustBadgeIcon name={badge.icon} />
                </span>
                <div className="min-w-0">
                  <h3 className="text-[17px]! font-bold! leading-[1.2]! tracking-[-0.01em]! text-[#111827] sm:text-[18px]! lg:text-[20px]! xl:text-[22px]!">
                    {badge.title}
                  </h3>
                  <p className="mt-1 text-[13.5px]! leading-[1.4]! text-[#4b5563] sm:text-[14px]! lg:text-[14px]! lg:mt-1.5 xl:text-[15px]! 2xl:text-[15.5px]!">
                    {badge.subtitle}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}

function TrustBadgeIcon({ name }: { name: string }) {
  if (name === "shield") return <ProtectionIcon />;
  if (name === "factory") return <GiftBoxIcon />;
  return <VerifiedCheckIcon />;
}

function VerifiedCheckIcon() {
  return (
    <svg viewBox="0 0 64 64" className="h-full w-full overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id="trust-check-fill" x1="10" y1="20" x2="48" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ff9a55" />
          <stop offset="0.48" stopColor="#ff6737" />
          <stop offset="1" stopColor="#ff3f2c" />
        </linearGradient>
      </defs>
      <path
        d="M10 25.5 20.5 17l9.5 12L49 4l9.5 8.5L30 52.5 20.5 42.5Z"
        transform="translate(3.5 3)"
        fill="#ffd9ce"
      />
      <path
        d="M10 25.5 20.5 17l9.5 12L49 4l9.5 8.5L30 52.5 20.5 42.5Z"
        fill="url(#trust-check-fill)"
      />
    </svg>
  );
}

function ProtectionIcon() {
  return (
    <svg viewBox="0 0 64 64" className="h-full w-full overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id="trust-shield-fill" x1="18" y1="8" x2="43" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffe27a" />
          <stop offset="0.48" stopColor="#fac23b" />
          <stop offset="1" stopColor="#e89c14" />
        </linearGradient>
        <linearGradient id="trust-shield-side" x1="30" y1="10" x2="48" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#f2b024" />
          <stop offset="1" stopColor="#cf860b" />
        </linearGradient>
      </defs>
      <path
        d="M29 4.5c6 3.6 12.7 5.5 19.5 6.6V29c0 16-8 27-19.5 33.5C17.5 56 9.5 45 9.5 29V11.1C16.3 10 23 8.1 29 4.5Z"
        transform="translate(4.2 2.4)"
        fill="url(#trust-shield-side)"
      />
      <path
        d="M29 4.5c6 3.6 12.7 5.5 19.5 6.6V29c0 16-8 27-19.5 33.5C17.5 56 9.5 45 9.5 29V11.1C16.3 10 23 8.1 29 4.5Z"
        fill="url(#trust-shield-fill)"
      />
      <path
        d="M29 4.5c6 3.6 12.7 5.5 19.5 6.6v5c-7-.8-13.7-2.7-19.5-5.8Z"
        fill="#fff"
        opacity=".28"
      />
      <text
        x="29"
        y="43"
        textAnchor="middle"
        fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
        fontSize="30"
        fontWeight="800"
        fill="#ffffff"
      >
        $
      </text>
    </svg>
  );
}

function GiftBoxIcon() {
  return (
    <svg viewBox="0 0 64 64" className="h-full w-full overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id="trust-gift-top" x1="8" y1="15" x2="53" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#faeccf" />
          <stop offset="1" stopColor="#f1dcb6" />
        </linearGradient>
        <linearGradient id="trust-gift-left" x1="8" y1="27" x2="32" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#f0d4ab" />
          <stop offset="1" stopColor="#e6c191" />
        </linearGradient>
        <linearGradient id="trust-gift-right" x1="36" y1="28" x2="56" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#e4bf90" />
          <stop offset="1" stopColor="#d7aa76" />
        </linearGradient>
        <linearGradient id="trust-gift-bow" x1="17" y1="8" x2="49" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ff9a48" />
          <stop offset="0.5" stopColor="#f46a20" />
          <stop offset="1" stopColor="#e54d13" />
        </linearGradient>
      </defs>
      <ellipse cx="33" cy="56" rx="23" ry="3.4" fill="#0b1f3a" opacity=".08" />
      <path d="M7 24 30 14l27 9-24 10Z" fill="url(#trust-gift-top)" />
      <path d="M7 24 33 33v21L7 43Z" fill="url(#trust-gift-left)" />
      <path d="M33 33 57 23v20L33 54Z" fill="url(#trust-gift-right)" />
      {/* Ribbon across the top face */}
      <path d="m19.5 16.1 26.5 9-2 5-26.5-9Z" fill="#ef671d" />
      <path d="m18.8 25.7 23.5-10 2.4 5.6-23.5 10Z" fill="#e25815" />
      {/* Ribbon down the front faces */}
      <path d="m18 28.6 7 2.5v20.7l-7-2.6Z" fill="#e9611a" />
      <path d="m40.8 30 6.2-2.4v20.2l-6.2 2.5Z" fill="#d95114" />
      {/* Bow */}
      <path d="M32 17.2C25.4 8.2 15.6 7 15.6 13c0 4.8 8.9 6.6 16.4 5.6Z" fill="url(#trust-gift-bow)" />
      <path d="M32.6 17.2C39.2 8.2 49 7 49 13c0 4.8-8.9 6.6-16.4 5.6Z" fill="url(#trust-gift-bow)" />
      <path d="M31.8 17.2c-5.4-4-11.2-4.7-13.2-2 3.4 2.8 8.5 3.7 13.2 3.1Z" fill="#c9440f" opacity=".55" />
      <path d="M32.8 17.2c5.4-4 11.2-4.7 13.2-2-3.4 2.8-8.5 3.7-13.2 3.1Z" fill="#c9440f" opacity=".5" />
      <rect x="29.2" y="14.7" width="7.4" height="7" rx="2.6" fill="#f06a1e" />
      <rect x="30.4" y="15.7" width="3" height="2.4" rx="1.2" fill="#ffb16c" opacity=".75" />
    </svg>
  );
}
