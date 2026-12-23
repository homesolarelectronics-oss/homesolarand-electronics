import {
  Activity,
  BadgeCheck,
  BatteryCharging,
  CloudSun,
  Factory,
  Headset,
  Leaf,
  Shield,
  ShieldCheck,
  Sun,
  Truck,
  Wrench,
  type LucideIcon,
} from "lucide-react";

const productIcons: Record<string, LucideIcon> = {
  activity: Activity,
  "badge-check": BadgeCheck,
  battery: BatteryCharging,
  "cloud-sun": CloudSun,
  factory: Factory,
  headset: Headset,
  leaf: Leaf,
  shield: ShieldCheck,
  "shield-outline": Shield,
  sun: Sun,
  truck: Truck,
  wrench: Wrench,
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
  const Icon = productIcons[name] ?? Sun;
  return <Icon className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
}
