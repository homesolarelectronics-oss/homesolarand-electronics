import {
  CellEmblemGlyph,
  GantryEmblemGlyph,
  LeafEmblemGlyph,
  PulseEmblemGlyph,
  RouteEmblemGlyph,
  SealEmblemGlyph,
  SignalGlyph,
  SolarEmblemGlyph,
  SpanGlyph,
  VaultEmblemGlyph,
} from "@/components/product/ProductGlyphs";

type EmblemComponent = (props: { className?: string; strokeWidth?: number }) => React.ReactNode;

const productEmblems: Record<string, EmblemComponent> = {
  activity: PulseEmblemGlyph,
  "badge-check": SealEmblemGlyph,
  battery: CellEmblemGlyph,
  "cloud-sun": SolarEmblemGlyph,
  factory: GantryEmblemGlyph,
  headset: SignalGlyph,
  leaf: LeafEmblemGlyph,
  shield: VaultEmblemGlyph,
  "shield-outline": VaultEmblemGlyph,
  sun: SolarEmblemGlyph,
  truck: RouteEmblemGlyph,
  wrench: SpanGlyph,
};

export function ProductIcon({
  name,
  className,
  strokeWidth = 1.7,
}: {
  name: string;
  className?: string;
  strokeWidth?: number;
}) {
  const Emblem = productEmblems[name] ?? SolarEmblemGlyph;
  return <Emblem className={className} strokeWidth={strokeWidth} />;
}
