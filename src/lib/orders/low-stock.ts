import "server-only";

import { Types } from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import { StockAlert } from "@/models/StockAlert";
import { getSetting } from "@/lib/admin/settings";
import { sendTemplatedEmail } from "@/lib/admin/mail";

/** Do not email the same product/variant more than once per day. */
const ALERT_COOLDOWN_MS = 24 * 60 * 60 * 1000;

export type LowStockInput = {
  productId: string | Types.ObjectId;
  productName: string;
  variantSku?: string | null;
  sku?: string | null;
  stock: number;
  threshold?: number | null;
};

/**
 * Emails the configured low-stock recipients when a product or variant is at
 * or below its threshold, with a daily cooldown per product/variant so a
 * falling stock level does not spam the inbox.
 */
export async function notifyLowStock(input: LowStockInput): Promise<void> {
  try {
    if (!Types.ObjectId.isValid(String(input.productId))) return;
    await connectToDatabase();

    const notifications = await getSetting("notifications");
    const recipients = notifications.recipients.lowStock.filter(Boolean);
    if (!notifications.enabled.lowStock || !recipients.length) return;

    const threshold = input.threshold ?? 5;
    const variantSku = input.variantSku ?? "";
    const productId = new Types.ObjectId(String(input.productId));
    const key = { productId, variantSku };

    if (input.stock > threshold) {
      await StockAlert.updateOne(
        key,
        { $set: { lastStock: input.stock, lastAlertedAt: null } },
        { upsert: true },
      );
      return;
    }

    const now = new Date();
    const existing = await StockAlert.findOne(key).lean();
    if (
      existing?.lastAlertedAt &&
      now.getTime() - new Date(existing.lastAlertedAt).getTime() < ALERT_COOLDOWN_MS
    ) {
      await StockAlert.updateOne(key, { $set: { lastStock: input.stock } });
      return;
    }

    await StockAlert.updateOne(
      key,
      {
        $set: {
          lastStock: input.stock,
          threshold,
          productName: input.productName,
          lastAlertedAt: now,
        },
      },
      { upsert: true },
    );

    const variables = {
      productName: input.productName,
      variantSku: input.variantSku || input.sku || "—",
      stockLeft: input.stock,
    };

    await Promise.all(
      recipients.map(async (recipient) => {
        try {
          await sendTemplatedEmail({
            templateKey: "low_stock_alert",
            to: recipient,
            variables,
            sentBy: "system",
          });
        } catch {
          // One failed recipient should not stop the rest.
        }
      }),
    );
  } catch {
    // Alert delivery is best-effort and must never fail the stock mutation.
  }
}
