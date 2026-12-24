import { NextResponse } from "next/server";
import { z } from "zod";
import { connectToDatabase } from "@/lib/mongodb";
import { Order } from "@/models/Order";
import { checkRateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/admin/auth";
import { hasValidOrigin } from "@/lib/request-security";

const paramsSchema = z.object({
  orderNumber: z.string().trim().min(1).max(60).regex(/^[A-Za-z0-9-]+$/),
});
const clickSchema = z.object({ token: z.string().min(10).max(200) });

export async function POST(
  request: Request,
  context: { params: Promise<{ orderNumber: string }> },
) {
  if (!hasValidOrigin(request)) {
    return NextResponse.json({ ok: false }, { status: 403 });
  }

  const ip = await getClientIp();
  if (!(await checkRateLimit(`wa-click:${ip}`, 60, 60 * 1000))) {
    return NextResponse.json({ ok: false }, { status: 429 });
  }

  const params = paramsSchema.safeParse(await context.params);
  if (!params.success) return NextResponse.json({ ok: false }, { status: 400 });

  const body = await request.json().catch(() => null);
  const parsed = clickSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });

  await connectToDatabase();
  const order = await Order.findOneAndUpdate(
    { orderNumber: params.data.orderNumber, token: parsed.data.token },
    { $inc: { "whatsapp.clickCount": 1 }, $set: { "whatsapp.lastClickedAt": new Date() } },
    { returnDocument: "after" },
  )
    .select("whatsapp.clickCount")
    .lean();

  if (!order) return NextResponse.json({ ok: false }, { status: 404 });
  return NextResponse.json({ ok: true, clickCount: order.whatsapp.clickCount });
}
