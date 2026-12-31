import "server-only";

import { Order } from "@/models/Order";
import { sendTemplatedEmail, siteUrl } from "@/lib/admin/mail";
import { getSetting } from "@/lib/admin/settings";
import { currencyDecimals } from "@/lib/money";
import {
  deliveryPinForOrder,
  getInvoiceSigningSecret,
  getLatestInvoiceByOrderId,
  getOrCreateDeliveryToken,
  toInvoiceSnapshot,
} from "@/lib/invoices";
import { enqueueDeliveryMessage, enqueueOrderPlacementMessages, processOutbox } from "@/lib/whatsapp/outbox";
import type { EmailTemplateKey } from "@/lib/emails/templates";
import type { OrderStatus } from "@/lib/admin/order-status";

export type InvoiceEmailPayload = {
  invoiceNumber: string;
  orderNumber: string;
  snapshot: ReturnType<typeof toInvoiceSnapshot>;
  deliveryToken?: string;
  pin?: string;
  issuedAt?: Date;
};

export async function notifyNewOrder(orderId: string) {
  try {
    const order = await Order.findById(orderId).lean();
    if (!order) return;

    const [notifications, general, whatsappOrder] = await Promise.all([
      getSetting("notifications"),
      getSetting("general"),
      getSetting("whatsappOrder"),
    ]);
    const symbol = general.currencySymbol;
    const decimals = currencyDecimals(general.currency);
    const items = order.items
      .map(
        (item) =>
          `${item.quantity} x ${item.name} - ${symbol}${item.lineTotal.toFixed(decimals)}`,
      )
      .join("<br />");
    const orderUrl = `${siteUrl()}/admin/orders/${String(order._id)}`;
    const invoiceUrl = `${siteUrl()}/invoice/${order.token}`;

    const invoice = await getLatestInvoiceByOrderId(orderId);
    let invoicePayload: InvoiceEmailPayload | null = null;
    let staffInvoicePayload: InvoiceEmailPayload | null = null;
    if (invoice) {
      const delivery = await getOrCreateDeliveryToken(String(invoice._id));
      const pin = order.deliveryCodeHash
        ? deliveryPinForOrder(getInvoiceSigningSecret(), {
            _id: order._id,
            deliveryCodeVersion: order.deliveryCodeVersion,
          })
        : "";
      const baseInvoice = {
        invoiceNumber: String(invoice.invoiceNumber ?? ""),
        orderNumber: order.orderNumber,
        snapshot: toInvoiceSnapshot(invoice),
        deliveryToken: delivery?.token,
        issuedAt: new Date(String(invoice.issuedAt ?? Date.now())),
      };
      invoicePayload = { ...baseInvoice, pin };
      staffInvoicePayload = baseInvoice;
    }

    if (notifications.enabled.orders && notifications.recipients.orders.length) {
      await Promise.all(
        notifications.recipients.orders.map(async (recipient) => {
          try {
            await sendTemplatedEmail({
              templateKey: "order_staff_notification",
              to: recipient,
              variables: {
                customerName: order.customer.name,
                customerPhone: order.customer.phone,
                orderNumber: order.orderNumber,
                orderTotal: `${symbol}${order.total.toFixed(decimals)}`,
                orderItems: items,
                orderUrl,
                invoiceUrl,
              },
              orderId: String(order._id),
              sentBy: "storefront",
              invoice: staffInvoicePayload ?? undefined,
            });
          } catch {
            return;
          }
        }),
      );
    }

    if (whatsappOrder.customerOrderEmail && order.customer.email) {
      try {
        await sendTemplatedEmail({
          templateKey: "order_confirmation",
          to: order.customer.email,
          variables: {
            customerName: order.customer.name,
            orderNumber: order.orderNumber,
            orderTotal: `${symbol}${order.total.toFixed(decimals)}`,
            invoiceUrl,
          },
          orderId: String(order._id),
          sentBy: "storefront",
          invoice: invoicePayload ?? undefined,
        });
      } catch {
        // Email is best-effort; WhatsApp delivery continues below.
      }
    }

    try {
      await enqueueOrderPlacementMessages(orderId);
      await processOutbox(10);
    } catch {
      // Outbox records stay pending and the cron route can retry later.
    }
  } catch {
    return;
  }
}

const ORDER_STATUS_EMAIL_TEMPLATES: Partial<Record<OrderStatus, EmailTemplateKey>> = {
  confirmed: "order_status_confirmed",
  processing: "order_status_processing",
  out_for_delivery: "order_status_out_for_delivery",
  delivered: "order_status_delivered",
  cancelled: "order_status_cancelled",
};

function trackingSummary(order: { courier?: string; trackingNumber?: string }) {
  return [order.courier, order.trackingNumber].filter(Boolean).join(" ");
}

/**
 * Sends the customer the email for an order status change and, on delivery,
 * enqueues the WhatsApp delivery message. Delivery failures are swallowed so a
 * notification problem never blocks an admin status update.
 */
export async function notifyOrderStatus(orderId: string, status: OrderStatus) {
  try {
    const order = await Order.findById(orderId).lean();
    if (!order) return;

    const templateKey = ORDER_STATUS_EMAIL_TEMPLATES[status];
    if (templateKey && order.customer.email) {
      const general = await getSetting("general");
      const decimals = currencyDecimals(general.currency);
      await sendTemplatedEmail({
        templateKey,
        to: order.customer.email,
        variables: {
          customerName: order.customer.name,
          orderNumber: order.orderNumber,
          orderTotal: `${general.currencySymbol}${order.total.toFixed(decimals)}`,
          trackingInfo: trackingSummary(order),
        },
        orderId: String(order._id),
        sentBy: "admin",
      });
    }

    if (status === "delivered") {
      try {
        await enqueueDeliveryMessage(orderId);
        await processOutbox(5);
      } catch {
        // Pending outbox rows are retried by the cron route.
      }
    }
  } catch {
    // Notification delivery is best-effort.
  }
}

export async function notifyPaymentRefunded(orderId: string) {
  try {
    const order = await Order.findById(orderId).lean();
    if (!order || !order.customer.email) return;

    const general = await getSetting("general");
    const decimals = currencyDecimals(general.currency);
    await sendTemplatedEmail({
      templateKey: "payment_refunded",
      to: order.customer.email,
      variables: {
        customerName: order.customer.name,
        orderNumber: order.orderNumber,
        orderTotal: `${general.currencySymbol}${order.total.toFixed(decimals)}`,
      },
      orderId: String(order._id),
      sentBy: "admin",
    });
  } catch {
    // Notification delivery is best-effort.
  }
}
