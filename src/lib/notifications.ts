import { getWhatsAppProvider } from "@/lib/whatsapp/provider";
import { sendTemplatedEmail } from "@/lib/admin/mail";
import type { EmailTemplateKey } from "@/lib/emails/templates";

export type NotificationChannel = "whatsapp" | "sms" | "email";

export type NotificationPayload = {
  to: string;
  channel: NotificationChannel;
  template: string;
  variables: Record<string, string>;
};

/**
 * Delivers a non-transactional customer notification. WhatsApp goes through
 * the configured Cloud API provider; email uses the configured SMTP templates.
 * Returns false when no provider is available or delivery fails so callers do
 * not mark unsent messages as delivered.
 */
export async function sendNotification(payload: NotificationPayload): Promise<boolean> {
  if (!payload.to.trim()) return false;
  try {
    if (payload.channel === "whatsapp") {
      const provider = getWhatsAppProvider();
      if (!provider.configured) return false;
      const result = await provider.sendTemplate({
        to: payload.to,
        templateName: payload.template,
        languageCode: "en",
        variables: Object.values(payload.variables),
      });
      return result.ok;
    }
    if (payload.channel === "email") {
      const result = await sendTemplatedEmail({
        templateKey: payload.template as EmailTemplateKey,
        to: payload.to,
        variables: payload.variables,
        sentBy: "system",
      });
      return result.ok;
    }
    return false;
  } catch {
    return false;
  }
}

export function buildAbandonmentMessage(
  stage: "reminder" | "social_proof" | "incentive",
  variables: {
    cartUrl: string;
    itemNames: string[];
    cartValue: number;
    /** Symbol of the currency the cart value is denominated in. */
    currencySymbol?: string;
    incentiveCode?: string;
    incentivePercent?: number;
    incentiveExpiresHours?: number;
  },
): { template: string; variables: Record<string, string> } {
  const symbol = variables.currencySymbol?.trim() || "FRw";
  const cartValue = `${variables.cartValue.toLocaleString("en-RW")} ${symbol}`;
  const baseVars = {
    cart_url: variables.cartUrl,
    item_list: variables.itemNames.join(", "),
    cart_value: cartValue,
  };

  switch (stage) {
    case "reminder":
      return {
        template: "cart_abandonment_reminder",
        variables: {
          ...baseVars,
          message: `You left ${variables.itemNames.length} item(s) in your cart worth ${cartValue}. Complete your order: ${variables.cartUrl}`,
        },
      };
    case "social_proof":
      return {
        template: "cart_abandonment_social_proof",
        variables: {
          ...baseVars,
          message: `Others are buying ${variables.itemNames[0]}! Don't miss out. Complete your order: ${variables.cartUrl}`,
        },
      };
    case "incentive":
      return {
        template: "cart_abandonment_incentive",
        variables: {
          ...baseVars,
          incentive_code: variables.incentiveCode ?? "",
          incentive_percent: String(variables.incentivePercent ?? 0),
          incentive_expires: `${variables.incentiveExpiresHours ?? 48}h`,
          message: `Get ${variables.incentivePercent ?? 5}% off with code ${variables.incentiveCode ?? "SAVE5"}! Expires in ${variables.incentiveExpiresHours ?? 48}h. Complete your order: ${variables.cartUrl}`,
        },
      };
  }
}