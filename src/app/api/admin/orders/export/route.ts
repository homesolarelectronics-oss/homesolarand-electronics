import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { getAdminSession } from "@/lib/admin/auth";
import { can } from "@/lib/admin/permissions";
import { getSetting } from "@/lib/admin/settings";
import { followUpCutoff } from "@/lib/admin/follow-up";
import { toCsv } from "@/lib/csv";
import {
  ORDER_STATUSES,
  PAYMENT_STATUSES,
  type OrderStatus,
  type PaymentStatus,
} from "@/lib/admin/order-status";
import { Invoice } from "@/models/Invoice";
import { Order } from "@/models/Order";

const HEADERS = [
  "order_number",
  "placed_at",
  "status",
  "payment_status",
  "payment_method",
  "customer_name",
  "customer_email",
  "customer_phone",
  "province",
  "district",
  "sector",
  "address",
  "landmark",
  "delivery_slot",
  "preferred_delivery_date",
  "item_count",
  "items",
  "subtotal",
  "discount",
  "shipping",
  "tax",
  "total",
  "coupon_code",
  "courier",
  "tracking_number",
  "invoice_number",
  "notes",
];

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ ok: false, error: "Authentication required." }, { status: 401 });
  }
  if (!can(session.role, "orders:read")) {
    return NextResponse.json({ ok: false, error: "Your role does not allow this action." }, { status: 403 });
  }

  const url = new URL(request.url);
  const params = url.searchParams;
  const whatsappOrder = await getSetting("whatsappOrder");

  const filter: Record<string, unknown> = {};
  const status = params.get("status") ?? "";
  if (ORDER_STATUSES.includes(status as OrderStatus)) filter.status = status;
  const payment = params.get("payment") ?? "";
  if (PAYMENT_STATUSES.includes(payment as PaymentStatus)) filter.paymentStatus = payment;
  const dateFrom = params.get("dateFrom") ?? "";
  const dateTo = params.get("dateTo") ?? "";
  if (dateFrom || dateTo) {
    const createdAt: Record<string, Date> = {};
    if (dateFrom) createdAt.$gte = new Date(dateFrom);
    if (dateTo) {
      const end = new Date(dateTo);
      if (!Number.isNaN(end.getTime())) end.setHours(23, 59, 59, 999);
      createdAt.$lte = end;
    }
    filter.createdAt = createdAt;
  }
  const minTotal = params.get("minTotal") ?? "";
  const maxTotal = params.get("maxTotal") ?? "";
  if (minTotal || maxTotal) {
    const total: Record<string, number> = {};
    if (minTotal && Number.isFinite(Number(minTotal))) total.$gte = Number(minTotal);
    if (maxTotal && Number.isFinite(Number(maxTotal))) total.$lte = Number(maxTotal);
    filter.total = total;
  }
  if (params.get("followUp") === "1") {
    filter.status = "new";
    filter.createdAt = {
      ...(filter.createdAt as Record<string, Date> | undefined),
      $lte: followUpCutoff(whatsappOrder.followUpMinutes),
    };
  }
  const q = (params.get("q") ?? "").trim();
  if (q) {
    const pattern = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [
      { orderNumber: pattern },
      { "customer.name": pattern },
      { "customer.email": pattern },
      { "customer.phone": pattern },
      { couponCode: pattern },
    ];
  }
  const invoiceFilter = params.get("invoice") ?? "";
  if (invoiceFilter === "issued" || invoiceFilter === "missing") {
    const invoiceOrderIds = await Invoice.distinct("orderId", { status: "issued" });
    filter._id = invoiceFilter === "issued" ? { $in: invoiceOrderIds } : { $nin: invoiceOrderIds };
  }

  await connectToDatabase();
  const orders = await Order.find(filter).sort({ createdAt: -1 }).limit(10000).lean();

  const invoiceDocs = orders.length
    ? await Invoice.find({
        orderId: { $in: orders.map((order) => order._id) },
        status: "issued",
      })
        .sort({ revision: -1 })
        .select("orderId invoiceNumber")
        .lean()
    : [];
  const invoiceByOrder = new Map<string, string>();
  for (const document of invoiceDocs) {
    const key = String(document.orderId);
    if (!invoiceByOrder.has(key)) invoiceByOrder.set(key, document.invoiceNumber);
  }

  const rows = orders.map((order) => ({
    order_number: order.orderNumber,
    placed_at: order.createdAt ? new Date(order.createdAt).toISOString() : "",
    status: order.status,
    payment_status: order.paymentStatus,
    payment_method: order.paymentMethod,
    customer_name: order.customer.name,
    customer_email: order.customer.email,
    customer_phone: order.customer.phone,
    province: order.delivery.city ?? "",
    district: order.delivery.district ?? "",
    sector: order.delivery.sector ?? "",
    address: order.delivery.line1 ?? "",
    landmark: order.delivery.landmark ?? "",
    item_count: order.items.reduce((total, item) => total + item.quantity, 0),
    items: order.items
      .map((item) => {
        const sku = item.variantSku ? ` [${item.variantSku}]` : "";
        return `${item.quantity} x ${item.name}${sku}`;
      })
      .join("; "),
    subtotal: order.subtotal,
    discount: (order.campaignDiscount ?? 0) + (order.couponDiscount ?? 0),
    shipping: order.shipping,
    tax: order.tax,
    total: order.total,
    coupon_code: order.couponCode ?? "",
    courier: order.courier ?? "",
    tracking_number: order.trackingNumber ?? "",
    invoice_number: invoiceByOrder.get(String(order._id)) ?? "",
    notes: order.delivery.notes ?? "",
  }));

  const csv = toCsv(HEADERS, rows);
  return new NextResponse(`\uFEFF${csv}`, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="orders-${new Date().toISOString().slice(0, 10)}.csv"`,
      "cache-control": "no-store",
    },
  });
}
