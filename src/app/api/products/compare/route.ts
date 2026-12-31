import { logServerError } from "@/lib/server-log";
import { NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";
import { z } from "zod";
import { connectToDatabase } from "@/lib/mongodb";
import { Product } from "@/models/Product";
import { getPricingCampaigns } from "@/lib/data";
import { getEffectivePrice, type PricingContext } from "@/lib/pricing";
import { serializeProduct } from "@/lib/serialize";
import { apiError, zodDetails } from "@/lib/api";
import { hasValidOrigin } from "@/lib/request-security";

const bodySchema = z.object({
  ids: z.array(z.string().regex(/^[a-f\d]{24}$/i)).max(4, "Maximum 4 products can be compared").default([]),
});

export async function POST(request: NextRequest) {
  try {
    if (!hasValidOrigin(request)) {
      return apiError("Cross-site request blocked.", 403);
    }

    const body = await request.json().catch(() => null);
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Maximum 4 products can be compared.", 400, zodDetails(parsed.error));
    }

    const uniqueIds = [...new Set(parsed.data.ids.map((id) => id.toLowerCase()))];
    if (uniqueIds.length === 0) {
      return NextResponse.json({ ok: true, products: [] });
    }
    const validIds = uniqueIds.map((id) => new Types.ObjectId(id));

    await connectToDatabase();
    const campaigns = await getPricingCampaigns();
    const context: PricingContext = { campaigns, now: new Date() };

    const products = await Product.find({ _id: { $in: validIds }, publishStatus: "active" })
      .populate("category")
      .lean();

    // Preserve the order from the request
    const productMap = new Map(products.map((p) => [p._id.toString(), p]));
    const ordered = validIds
      .map((id) => productMap.get(id.toString()))
      .filter((p): p is typeof p & NonNullable<typeof p> => Boolean(p));

    const withPricing = ordered.map((product) => {
      const serialized = serializeProduct(product as never);
      if (serialized.price == null) return serialized;
      const quote = getEffectivePrice(
        { id: serialized.id, price: serialized.price, categoryId: serialized.category.id },
        null,
        context,
      );
      return { ...serialized, pricing: quote };
    });

    return NextResponse.json({ ok: true, products: withPricing });
  } catch (error) {
    logServerError("products:compare", error);
    return NextResponse.json({ ok: false, error: "Products could not be compared. Please try again." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
