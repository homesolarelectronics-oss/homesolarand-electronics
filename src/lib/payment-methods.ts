import type { PaymentSettings } from "@/lib/admin/settings-defaults";

export const CHECKOUT_PAYMENT_METHODS = ["cash_on_delivery", "mobile_money", "card"] as const;
export type CheckoutPaymentMethod = (typeof CHECKOUT_PAYMENT_METHODS)[number];

export const CHECKOUT_PAYMENT_LABELS: Record<CheckoutPaymentMethod, string> = {
  cash_on_delivery: "Cash on delivery",
  mobile_money: "Mobile money",
  card: "Card",
};

export const CHECKOUT_PAYMENT_DESCRIPTIONS: Record<CheckoutPaymentMethod, string> = {
  cash_on_delivery: "Pay the delivery agent when your order arrives.",
  mobile_money: "Our team shares the payment number on WhatsApp before dispatch.",
  card: "Our team sends a secure payment link on WhatsApp before dispatch.",
};

export type CheckoutPaymentOption = {
  value: CheckoutPaymentMethod;
  label: string;
  description: string;
};

/** Payment methods the storefront is allowed to offer, in display order. */
export function enabledCheckoutPaymentMethods(payments: PaymentSettings): CheckoutPaymentOption[] {
  const enabled: Record<CheckoutPaymentMethod, boolean> = {
    cash_on_delivery: payments.cashOnDelivery,
    mobile_money: payments.mobileMoney,
    card: payments.card,
  };

  return CHECKOUT_PAYMENT_METHODS.filter((method) => enabled[method]).map((value) => ({
    value,
    label: CHECKOUT_PAYMENT_LABELS[value],
    description: CHECKOUT_PAYMENT_DESCRIPTIONS[value],
  }));
}

export function isCheckoutPaymentMethod(value: string): value is CheckoutPaymentMethod {
  return (CHECKOUT_PAYMENT_METHODS as readonly string[]).includes(value);
}
