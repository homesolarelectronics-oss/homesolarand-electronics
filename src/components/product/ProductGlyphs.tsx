import type { ReactNode, SVGProps } from "react";

type GlyphProps = Omit<SVGProps<SVGSVGElement>, "children"> & {
  strokeWidth?: number;
};

function Svg({
  strokeWidth = 1.7,
  className,
  children,
  ...props
}: GlyphProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      {children}
    </svg>
  );
}

/** Editorial back/forward chevron with a split echo. */
export function ChevronGlyph({
  direction = "left",
  className,
  strokeWidth = 2,
}: GlyphProps & { direction?: "left" | "right" }) {
  return (
    <Svg className={className} strokeWidth={strokeWidth}>
      <g transform={direction === "right" ? "matrix(-1 0 0 1 24 0)" : undefined}>
        <path d="M14.8 4.8 7.4 12l7.4 7.2" />
        <path d="M19.2 7.8 14.6 12l4.6 4.2" opacity="0.38" strokeLinecap="square" />
      </g>
    </Svg>
  );
}

/** Four-point prism used for ratings instead of the familiar five-point star. */
export function RadianceGlyph({
  filled = false,
  className,
  strokeWidth = 1.7,
}: GlyphProps & { filled?: boolean }) {
  return (
    <Svg className={className} strokeWidth={filled ? 0 : strokeWidth}>
      <path
        d="M12 2.5 14.6 9.4 21.5 12 14.6 14.6 12 21.5 9.4 14.6 2.5 12 9.4 9.4 12 2.5Z"
        fill={filled ? "currentColor" : "none"}
      />
    </Svg>
  );
}

/** Aperture crop marks with a faceted lens — replaces the magnifying glass. */
export function OpticalGlyph({ className, strokeWidth = 1.7 }: GlyphProps) {
  return (
    <Svg className={className} strokeWidth={strokeWidth}>
      <path d="M4 8.5V5.2A1.2 1.2 0 0 1 5.2 4h3.3M15.5 4h3.3A1.2 1.2 0 0 1 20 5.2v3.3M20 15.5v3.3a1.2 1.2 0 0 1-1.2 1.2h-3.3M8.5 20H5.2A1.2 1.2 0 0 1 4 18.8v-3.3" />
      <path d="m12 8.1 3.9 3.9-3.9 3.9L8.1 12 12 8.1Z" />
      <circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none" />
    </Svg>
  );
}

/** Broken diagonal cross — calmer than a standard X. */
export function CrossGlyph({ className, strokeWidth = 1.8 }: GlyphProps) {
  return (
    <Svg className={className} strokeWidth={strokeWidth}>
      <path d="M6 6.2 10.2 10.4M13.8 13.6 18 17.8M18 6.2l-4.2 4.2M10.2 13.6 6 17.8" />
    </Svg>
  );
}

/** Orbit-and-core mark used for wishlist instead of a heart. */
export function OrbitSaveGlyph({
  active = false,
  className,
  strokeWidth = 1.7,
}: GlyphProps & { active?: boolean }) {
  return (
    <Svg className={className} strokeWidth={strokeWidth}>
      <circle cx="12" cy="12" r="5.1" fill={active ? "currentColor" : "none"} />
      <path d="M3.6 9.1c3.2-1.9 8.6-2.4 13.2-.8M20.4 14.9c-3.2 1.9-8.6 2.4-13.2.8" />
      <circle cx="19.1" cy="6.2" r="1.5" fill="currentColor" stroke="none" />
    </Svg>
  );
}

export function OrbitSpinnerGlyph({ className, strokeWidth = 1.7 }: GlyphProps) {
  return (
    <Svg className={className} strokeWidth={strokeWidth}>
      <path d="M20 12a8 8 0 1 1-2.3-5.6" />
      <path d="M3.6 9.1c3.2-1.9 8.6-2.4 13.2-.8" opacity="0.55" />
      <circle cx="19.1" cy="6.2" r="1.4" fill="currentColor" stroke="none" />
    </Svg>
  );
}

/** Folded ribbon mark used as the compact wishlist fallback. */
export function KeepsakeGlyph({
  active = false,
  className,
  strokeWidth = 1.7,
}: GlyphProps & { active?: boolean }) {
  return (
    <Svg className={className} strokeWidth={strokeWidth}>
      <path
        d="M7.4 4.4h9.2v15.2L12 16.4l-4.6 3.2V4.4Z"
        fill={active ? "currentColor" : "none"}
      />
      <path d="M9.8 8.4h4.4" opacity="0.5" />
      <path d="m17.6 6.2 2.2-1.6" opacity="0.45" />
    </Svg>
  );
}

/** Manifest lines with an offset entry arrow — replaces shopping bags. */
export function ManifestGlyph({ className, strokeWidth = 1.7 }: GlyphProps) {
  return (
    <Svg className={className} strokeWidth={strokeWidth}>
      <path d="M4 6.8h9.2M4 12h6.7M4 17.2h9.2" />
      <path d="M16.9 7.1 20.1 10l-3.2 2.9M14 10h6" />
    </Svg>
  );
}

/** Faceted impulse mark for immediate checkout. */
export function ImpulseGlyph({ className, strokeWidth = 1.7 }: GlyphProps) {
  return (
    <Svg className={className} strokeWidth={strokeWidth}>
      <path d="M13.4 3.1 6.7 13h4.8l-1 7.8 6.7-9.9h-4.9l1.1-7.8Z" />
      <path d="M3.4 5.2 5.2 3.4M20.6 20.8l-1.8 1.8" opacity="0.4" />
    </Svg>
  );
}

/** Broadcast core mark for quote/contact actions. */
export function SignalGlyph({ className, strokeWidth = 1.7 }: GlyphProps) {
  return (
    <Svg className={className} strokeWidth={strokeWidth}>
      <circle cx="12" cy="12" r="1.9" fill="currentColor" stroke="none" />
      <path d="M8.2 8.2a5.4 5.4 0 0 1 7.6 0" />
      <path d="M5.1 5.1a9.8 9.8 0 0 1 13.8 0" />
      <path d="M10.1 15.8a3.2 3.2 0 0 1 3.8 0" opacity="0.42" />
    </Svg>
  );
}

/** Caliper span mark for the size guide. */
export function SpanGlyph({ className, strokeWidth = 1.7 }: GlyphProps) {
  return (
    <Svg className={className} strokeWidth={strokeWidth}>
      <path d="M4 7.4v9.2M20 7.4v9.2M4 12h16" />
      <path d="m7.4 9.4-3.4 2.6 3.4 2.6M16.6 9.4 20 12l-3.4 2.6" />
    </Svg>
  );
}

/** Cut-diamond notation mark for highlights and store replies. */
export function FacetMarkGlyph({ className, strokeWidth = 1.7 }: GlyphProps) {
  return (
    <Svg className={className} strokeWidth={strokeWidth}>
      <path d="M12 3.5 20.5 12 12 20.5 3.5 12 12 3.5Z" />
      <path d="m8.4 12 2.4 2.4 4.8-4.9" />
    </Svg>
  );
}

/** Fork-tailed arrow used for links and form submissions. */
export function ArrowTailGlyph({ className, strokeWidth = 1.8 }: GlyphProps) {
  return (
    <Svg className={className} strokeWidth={strokeWidth}>
      <path d="M4 12h14.5M13.2 6.4 18.9 12l-5.7 5.6" />
      <path d="m4 9.2 2.8 2.8L4 14.8" opacity="0.42" />
    </Svg>
  );
}

/** Faceted plus mark for quantity increases. */
export function AddGlyph({ className, strokeWidth = 1.8 }: GlyphProps) {
  return (
    <Svg className={className} strokeWidth={strokeWidth}>
      <path d="M12 5v14M5 12h14" />
      <circle cx="12" cy="12" r="1.15" fill="currentColor" stroke="none" />
    </Svg>
  );
}

/** Split-bar minus mark for quantity decreases. */
export function SubtractGlyph({ className, strokeWidth = 1.8 }: GlyphProps) {
  return (
    <Svg className={className} strokeWidth={strokeWidth}>
      <path d="M5 12h14" />
      <path d="M7.5 8.6h9" opacity="0.34" />
    </Svg>
  );
}

/** Angular observer mark for customer attribution. */
export function ProfileGlyph({ className, strokeWidth = 1.7 }: GlyphProps) {
  return (
    <Svg className={className} strokeWidth={strokeWidth}>
      <circle cx="12" cy="8.1" r="3.1" />
      <path d="M5.2 19.4c.7-3.6 3.4-5.6 6.8-5.6 3.3 0 5.9 2 6.8 5.6" />
      <path d="M4.2 5.2 5.5 3.9M19.8 5.2l-1.3-1.3" opacity="0.42" />
    </Svg>
  );
}

/** Diamond clock mark for dates instead of a round clock face. */
export function EpochGlyph({ className, strokeWidth = 1.7 }: GlyphProps) {
  return (
    <Svg className={className} strokeWidth={strokeWidth}>
      <path d="M12 3.2 20.8 12 12 20.8 3.2 12 12 3.2Z" />
      <path d="M12 7.6V12l3 2" />
    </Svg>
  );
}

/** Folded dispatch wedge for sending a question. */
export function DispatchGlyph({ className, strokeWidth = 1.7 }: GlyphProps) {
  return (
    <Svg className={className} strokeWidth={strokeWidth}>
      <path d="m3.8 5.2 16.4 6.8-16.4 6.8 2.6-6.8-2.6-6.8Z" />
      <path d="M6.4 12h13.8" />
    </Svg>
  );
}

/** Diamond query mark for the empty Q&A state. */
export function QueryMarkGlyph({ className, strokeWidth = 1.7 }: GlyphProps) {
  return (
    <Svg className={className} strokeWidth={strokeWidth}>
      <path d="M12 3.5 20.5 12 12 20.5 3.5 12 12 3.5Z" />
      <path d="M9.8 9.4a2.4 2.4 0 1 1 3.6 2.1c-.9.5-1.4 1.1-1.4 2.1" />
      <circle cx="12" cy="16.7" r="0.9" fill="currentColor" stroke="none" />
    </Svg>
  );
}

/* ── Trust / product emblems ───────────────────────────────────────────── */

export function SealEmblemGlyph({ className, strokeWidth = 1.7 }: GlyphProps) {
  return (
    <Svg className={className} strokeWidth={strokeWidth}>
      <path d="M12 2.8 14.9 4.8l3.4.3.3 3.4 1.9 2.9-1.9 2.9-.3 3.4-3.4.3-2.9 1.9-2.9-1.9-3.4-.3-.3-3.4L3.5 11.4l1.9-2.9.3-3.4 3.4-.3L12 2.8Z" />
      <path d="m8.5 12.1 2.3 2.3 4.8-4.9" />
    </Svg>
  );
}

export function VaultEmblemGlyph({ className, strokeWidth = 1.7 }: GlyphProps) {
  return (
    <Svg className={className} strokeWidth={strokeWidth}>
      <path d="M12 3 19.8 7.4v9.2L12 21l-7.8-4.4V7.4L12 3Z" />
      <path d="m12 8 3 4-3 4-3-4 3-4Z" />
      <circle cx="12" cy="12" r="0.9" fill="currentColor" stroke="none" />
    </Svg>
  );
}

export function GantryEmblemGlyph({ className, strokeWidth = 1.7 }: GlyphProps) {
  return (
    <Svg className={className} strokeWidth={strokeWidth}>
      <path d="M3.5 19.5h17M5 19.5V9l4.4 2.8V9l4.4 2.8V6.4l4.7 2.8v10.3" />
      <path d="M8 15.5h2.2M13 15.5h2.2" opacity="0.6" />
    </Svg>
  );
}

export function RouteEmblemGlyph({ className, strokeWidth = 1.7 }: GlyphProps) {
  return (
    <Svg className={className} strokeWidth={strokeWidth}>
      <path d="M3.5 17h3.2c3.8 0 3.8-10 7.6-10h4.2" />
      <path d="m16.2 4.5 2.6 2.5-2.6 2.6" />
      <circle cx="6.5" cy="17" r="1.3" fill="currentColor" stroke="none" />
      <path d="M14 17h4.5" opacity="0.45" />
    </Svg>
  );
}

export function SolarEmblemGlyph({ className, strokeWidth = 1.7 }: GlyphProps) {
  return (
    <Svg className={className} strokeWidth={strokeWidth}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7" />
    </Svg>
  );
}

export function CellEmblemGlyph({ className, strokeWidth = 1.7 }: GlyphProps) {
  return (
    <Svg className={className} strokeWidth={strokeWidth}>
      <rect x="3.5" y="7" width="14" height="10" rx="1.2" />
      <path d="M20.5 10.2v3.6M7 10v4M10.5 10v4M14 10v4" />
    </Svg>
  );
}

export function PulseEmblemGlyph({ className, strokeWidth = 1.7 }: GlyphProps) {
  return (
    <Svg className={className} strokeWidth={strokeWidth}>
      <path d="M3.5 12h4l2.2-5.2 3.8 10.4 2.2-5.2h4.8" />
    </Svg>
  );
}

export function LeafEmblemGlyph({ className, strokeWidth = 1.7 }: GlyphProps) {
  return (
    <Svg className={className} strokeWidth={strokeWidth}>
      <path d="M19.5 4.5C11 4.5 5 8.4 4 16.2c3.9.3 7.2-.4 9.6-2.3 2.6-2 4.6-5 5.9-9.4Z" />
      <path d="M4.2 19.8c2.9-4.5 6.6-7.7 11.2-10" />
    </Svg>
  );
}
