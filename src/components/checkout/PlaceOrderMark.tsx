/**
 * Bespoke checkout mark: two offset currents wrapping a single point. It is
 * intentionally not a library icon or a familiar symbol so the primary CTA
 * keeps its own Homesolar identity.
 */
export function PlaceOrderMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M5.1 9.2c0-2.3 1.8-4.1 4.1-4.1 2.9 0 3.8 3.2 6.2 3.2 1.9 0 3.5-1.5 3.5-3.4"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M18.9 14.8c0 2.3-1.8 4.1-4.1 4.1-2.9 0-3.8-3.2-6.2-3.2-1.9 0-3.5 1.5-3.5 3.4"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <circle cx="12" cy="12" r="2.2" fill="currentColor" />
    </svg>
  );
}
