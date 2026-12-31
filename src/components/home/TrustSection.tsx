import type { TrustBadge } from "@/types";

/**
 * Trust band: four confidence points in clean rounded cards.
 */
export function TrustSection({
  logo: _logo,
  brandName: _brandName,
  badges,
}: {
  logo?: string | null;
  brandName: string;
  badges: TrustBadge[];
}) {
  void _logo;
  void _brandName;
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
    <section aria-label="Why shop with us" className="py-8 sm:py-10">
      <div className="container-page">
        {items.length > 0 ? (
          <div className={`grid grid-cols-1 gap-4 ${gridClass}`}>
            {items.map((badge, index) => (
              <div
                key={`${badge.title}-${index}`}
                className="flex items-center gap-4 rounded-2xl border border-line bg-white p-5 shadow-[0_4px_14px_rgba(16,24,40,0.04)]"
              >
                <span className="flex h-14 w-14 shrink-0 items-center justify-center self-center sm:h-16 sm:w-16">
                  <TrustBadgeIcon name={badge.icon} />
                </span>
                <div className="min-w-0 flex-1 border-l border-line pl-4">
                  <p className="text-[16px] leading-7 text-muted">
                    <span className="block text-[20px] font-bold leading-7 tracking-[-0.01em] text-navy">
                      {badge.title}
                    </span>
                    <span className="mt-1 block">{badge.subtitle}</span>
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
      <path
        d="M10 25.5 20.5 17l9.5 12L49 4l9.5 8.5L30 52.5 20.5 42.5Z"
        fill="none"
        stroke="#111111"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      <path
        d="M18.5 27.5L26.5 21L32 28L45 11.5"
        fill="none"
        stroke="#111111"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ProtectionIcon() {
  return (
    <svg viewBox="0 0 64 64" className="h-full w-full overflow-visible" aria-hidden="true">
      <path
        d="M29 6c6 3.6 12.7 5.5 19.5 6.6V30.5c0 16-8 27-19.5 33.5C17.5 57.5 9.5 46.5 9.5 30.5V12.6C16.3 11.5 23 9.6 29 6Z"
        fill="none"
        stroke="#111111"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      <path
        d="M29 14v30"
        stroke="#111111"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeOpacity="0.35"
      />
      <path
        d="M22 31.5H36"
        stroke="#111111"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M29 24.5V38.5"
        stroke="#111111"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function GiftBoxIcon() {
  return (
    <svg viewBox="0 0 64 64" className="h-full w-full overflow-visible" aria-hidden="true">
      <path d="M10 24 30 15l24 9-24 9Z" fill="none" stroke="#111111" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M10 24 30 33v20L10 43Z" fill="none" stroke="#111111" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M30 33 54 24v19L30 53Z" fill="none" stroke="#111111" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M21 19.2 43 28.2" stroke="#111111" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M39.5 19.5 18 28.8" stroke="#111111" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M26.5 31.2V50.5" stroke="#111111" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M40.5 26.3V45.5" stroke="#111111" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M30 20c-4.5-7-11.5-8-11.5-3.5 0 3.8 6.8 5.2 11.5 4.3Z" fill="none" stroke="#111111" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M30.8 20c4.5-7 11.5-8 11.5-3.5 0 3.8-6.8 5.2-11.5 4.3Z" fill="none" stroke="#111111" strokeWidth="2.2" strokeLinejoin="round" />
    </svg>
  );
}
