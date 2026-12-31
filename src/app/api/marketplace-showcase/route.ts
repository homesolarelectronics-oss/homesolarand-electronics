import { connection, NextResponse } from "next/server";
import { logServerError } from "@/lib/server-log";
import { connectToDatabase } from "@/lib/mongodb";
import { Category } from "@/models/Category";
import { Product } from "@/models/Product";
import { SMALL_PART_CATEGORY_SLUGS } from "@/lib/catalog/small-parts";
import { getNavCategories } from "@/lib/data";
import { buildMarketplaceShowcase } from "@/lib/marketplace-showcase";

export async function GET() {
  await connection();
  try {
    await connectToDatabase();

    const smallPartIds = await Category.find({ slug: { $in: [...SMALL_PART_CATEGORY_SLUGS] } })
      .select("_id")
      .lean();
    const smallIds = new Set(smallPartIds.map((category) => String(category._id)));

    const supers = await Category.find({ slug: { $in: ["electronics", "solar-system"] } })
      .select("_id")
      .lean();
    if (!supers.length) return NextResponse.json({ categories: [], frequentlySearched: [], promoSlides: [] });

    const children = await Category.find({ parent: { $in: supers.map((category) => category._id) } })
      .select("_id")
      .lean();

    const allowed = [...supers, ...children]
      .map((category) => category._id)
      .filter((id) => !smallIds.has(String(id)));
    if (!allowed.length) return NextResponse.json({ categories: [], frequentlySearched: [], promoSlides: [] });

    const products = await Product.aggregate<{
      _id: unknown;
      name: string;
      slug: string;
      image: string;
      categoryName: string;
      categorySlug: string;
    }>([
      {
        $match: {
          publishStatus: { $nin: ["draft", "archived"] },
          category: { $in: allowed },
          image: { $regex: "^https://" },
        },
      },
      { $sample: { size: 36 } },
      { $lookup: { from: "categories", localField: "category", foreignField: "_id", as: "category" } },
      { $unwind: "$category" },
      {
        $project: {
          _id: 1,
          name: 1,
          slug: 1,
          image: 1,
          categoryName: "$category.name",
          categorySlug: "$category.slug",
        },
      },
    ]).exec();

    const pool = products.map((product) => ({
      id: String(product._id),
      name: product.name,
      slug: product.slug,
      image: product.image,
      categoryName: String(product.categoryName ?? ""),
      categorySlug: String(product.categorySlug ?? ""),
    }));

    // Sidebar categories use the same active, ordered list as the header's
    // "All categories" menu so both surfaces always match the catalogue.
    const categories = await getNavCategories();

    const data = buildMarketplaceShowcase({
      storeName: "Solar Home System & Electronic",
      whatsappNumber: "250783110111",
      categories,
      products: pool,
    });

    return NextResponse.json(data, {
      headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600" },
    });
  } catch (error) {
    logServerError("marketplace:showcase", error);
    return NextResponse.json(
      { categories: [], frequentlySearched: [], promoSlides: [] },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}