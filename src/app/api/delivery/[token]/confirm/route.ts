import { after, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit } from "@/lib/rate-limit";
import { getInvoiceByDeliveryToken, getInvoiceSettings } from "@/lib/invoices";
import { confirmDelivery } from "@/lib/delivery";
import { getClientIp, getUserAgent } from "@/lib/admin/auth";
import { enqueueDeliveryMessage, processOutbox } from "@/lib/whatsapp/outbox";
import { logServerError } from "@/lib/server-log";

const confirmSchema = z.object({
  pin: z.string().regex(/^\d{6}$/, "Enter the 6 digit delivery code.").optional(),
  confirmedBy: z.string().trim().min(1, "Enter the confirming agent name.").max(120),
  collectedAmount: z.number().finite().min(0).max(1_000_000_000),
  collectedMethod: z.enum(["cash", "mobile_money"]).default("cash"),
  coordinates: z
    .object({
      lat: z.number().finite().min(-90).max(90),
      lng: z.number().finite().min(-180).max(180),
      accuracy: z.number().finite().min(0).max(1_000_000).optional(),
    })
    .nullable()
    .optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  const { token } = await context.params;

  const ip = await getClientIp();
  const [allowedByIp, allowedByToken] = await Promise.all([
    checkRateLimit(`delivery:confirm:ip:${ip}`, 10, 60 * 1000),
    checkRateLimit(`delivery:confirm:token:${token}`, 10, 60 * 1000),
  ]);
  if (!allowedByIp || !allowedByToken) {
    return NextResponse.json({ ok: false, error: "Too many delivery attempts. Try again later." }, { status: 429 });
  }

  let invoice;
  try {
    invoice = await getInvoiceByDeliveryToken(token);
  } catch (error) {
    logServerError("delivery:lookup", error);
    return NextResponse.json(
      { ok: false, error: "Delivery could not be loaded. Please try again." },
      { status: 500 },
    );
  }
  if (!invoice) {
    return NextResponse.json({ ok: false, error: "Delivery link not found." }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = confirmSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Check the delivery details.", details: parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) },
      { status: 422 },
    );
  }

  let invoiceSettings;
  try {
    invoiceSettings = await getInvoiceSettings();
  } catch (error) {
    logServerError("delivery:settings", error);
    return NextResponse.json(
      { ok: false, error: "Delivery could not be confirmed. Please try again." },
      { status: 500 },
    );
  }
  if (invoiceSettings.confirmationMode !== "scan_only" && !parsed.data.pin) {
    return NextResponse.json(
      {
        ok: false,
        error: "Enter the 6 digit delivery code.",
        details: [{ path: ["pin"], message: "Enter the 6 digit delivery code." }],
      },
      { status: 422 },
    );
  }

  let result;
  try {
    result = await confirmDelivery({
      orderId: String(invoice.orderId),
      deliveryToken: token,
      pin: parsed.data.pin ?? "",
      confirmedBy: parsed.data.confirmedBy,
      collectedAmount: parsed.data.collectedAmount,
      collectedMethod: parsed.data.collectedMethod === "mobile_money" ? "mobile_money" : "cash_on_delivery",
      coordinates: parsed.data.coordinates ?? null,
      userAgent: await getUserAgent(),
      ip,
    });
  } catch (error) {
    logServerError("delivery:confirm", error);
    return NextResponse.json(
      { ok: false, error: "Delivery could not be confirmed. Please try again." },
      { status: 500 },
    );
  }

  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: result.locked ? 423 : 400 });
  }

  if (!result.alreadyDelivered) {
    const orderId = String(invoice.orderId);
    after(async () => {
      try {
        await enqueueDeliveryMessage(orderId);
        await processOutbox(5);
      } catch (error) {
        logServerError("delivery:confirm-outbox", error);
        // Pending outbox rows are retried by the cron route.
      }
    });
  }

  return NextResponse.json({
    ok: true,
    delivered: !result.alreadyDelivered,
    alreadyDelivered: result.alreadyDelivered,
    orderNumber: result.orderNumber,
    deliveredAt: result.deliveredAt ?? null,
    mismatch: result.mismatch ?? false,
  });
}
