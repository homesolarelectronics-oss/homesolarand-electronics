import { fromMinor, toMinor } from "@/lib/money";

/** Rwanda's standard VAT rate (%). */
export const RWANDA_VAT_RATE = 18;

export type VatBreakdown = {
  /** Amount before VAT. */
  net: number;
  /** VAT added on top of the net amount. */
  vat: number;
  /** Amount including VAT. */
  gross: number;
  /** VAT rate used for the calculation, clamped to 0..100. */
  rate: number;
};

/**
 * Falls back to Rwanda's 18% VAT rate when the configured rate is missing or
 * zero, so an EBM receipt always carries a VAT breakdown.
 */
export function resolveVatRate(configuredRate: number | null | undefined): number {
  const rate = Number(configuredRate);
  if (!Number.isFinite(rate) || rate <= 0) return RWANDA_VAT_RATE;
  return Math.min(rate, 100);
}

/**
 * Adds VAT on top of a net amount using integer minor units so rounding never
 * drifts:
 *
 *   vat   = round(net * rate / 100)
 *   gross = net + vat
 *
 * Example (18%): net 100,000 -> VAT 18,000, gross 118,000.
 * Example (18%): net 118,000 -> VAT 21,240, gross 139,240.
 */
export function vatAddedTo(
  netAmount: number,
  ratePercent: number = RWANDA_VAT_RATE,
): VatBreakdown {
  const rate = Number.isFinite(ratePercent) ? Math.min(Math.max(ratePercent, 0), 100) : 0;
  const netMinor = Math.max(0, toMinor(netAmount));
  const vatMinor = Math.round((netMinor * rate) / 100);
  const grossMinor = netMinor + vatMinor;

  return {
    net: fromMinor(netMinor),
    vat: fromMinor(vatMinor),
    gross: fromMinor(grossMinor),
    rate,
  };
}
