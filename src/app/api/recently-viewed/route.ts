import { NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import { VisitHistory } from "@/models/VisitHistory";
import { Product } from "@/models/Product";
import { readSessionId } from "@/lib/session";
import { getSetting } from "@/lib/admin/settings";
import { getPricingCampaigns } from "@/lib/data";
import { getEffectivePrice, quoteForVariants, type PricingContext } from "@/lib/pricing";
import { serializeProduct } from "@/lib/serialize";
import type { Product as ProductType } from "@/types";

export async function GET(request: NextRequest) {
  try {
    const settings = await getSetting("personalization");
    if (!settings.enabled || !settings.recentlyViewed.enabled) {
      return NextResponse.json({ ok: true, products: [] }, { headers: { "Cache-Control": "no-store" } });
    }

    const sessionId = await readSessionId();
    if (!sessionId) {
      return NextResponse.json({ ok: true, products: [] }, { headers: { "Cache-Control": "no-store" } });
    }

    const limit = Math.min(Math.max(1, settings.recentlyViewed.limit), 24);
    const exclude = request.nextUrl.searchParams.get("exclude")?.trim() ?? "";
    await connectToDatabase();
    const history = await VisitHistory.findOne({ sessionId }).lean();
    const ids = (history?.productIds ?? [])
      .map((id) => id.toString())
      .filter((id) => id !== exclude && Types.ObjectId.isValid(id))
      .slice(0, limit);
    if (!ids.length) {
      return NextResponse.json({ ok: true, products: [] }, { headers: { "Cache-Control": "no-store" } });
    }

    const [campaigns, docs] = await Promise.all([
      getPricingCampaigns(),
      Product.find({
        _id: { $in: ids.map((id) => new Types.ObjectId(id)) },
        publishStatus: { $nin: ["draft", "archived"] },
      })
        .populate("category")
        .lean(),
    ]);
    const context: PricingContext = { campaigns, now: new Date(), couponApplied: false };
    const byId = new Map<string, ProductType>();
    for (const doc of docs) {
      const serialized = serializeProduct(doc as never) as ProductType;
      if (serialized.price == null) {
        byId.set(serialized.id, serialized);
        continue;
      }
      const base = {
        id: serialized.id,
        price: serialized.price,
        categoryId: serialized.category?.id || null,
      };
      byId.set(serialized.id, {
        ...serialized,
        pricing: getEffectivePrice(base, null, context),
        variantPricing: quoteForVariants(
          base,
          serialized.variants.map((variant) => ({
            sku: variant.sku,
            price: variant.price,
            compareAtPrice: variant.compareAtPrice ?? null,
          })),
          context,
        ),
      });
    }

    const products = ids
      .map((id) => byId.get(id))
      .filter((product): product is ProductType => Boolean(product));

    return NextResponse.json({ ok: true, products }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ ok: false, error: "Failed to load recently viewed products", products: [] }, { status: 500 });
  }
}
