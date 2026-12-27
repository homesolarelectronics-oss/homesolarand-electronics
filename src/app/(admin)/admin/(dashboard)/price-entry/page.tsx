import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { PriceEntryGrid } from "@/components/admin/catalog/PriceEntryGrid";
import { guardPage } from "@/lib/admin/page-guard";
import { getSetting } from "@/lib/admin/settings";
import { categoryRank } from "@/lib/admin/category-priority";
import { connectToDatabase } from "@/lib/mongodb";
import { Category } from "@/models/Category";
import { Product } from "@/models/Product";
import { resolveProductImage } from "@/lib/product-image";
import type { PriceEntryProduct } from "@/lib/admin/price-entry";

export const metadata = { title: "Price & quantity entry" };

export default async function PriceEntryPage() {
  await guardPage("price_entry:read");
  await connectToDatabase();

  const [general, categories, products] = await Promise.all([
    getSetting("general"),
    Category.find({}).select("name slug parent").lean(),
    Product.find({ publishStatus: { $ne: "archived" } })
      .populate<{ category: { _id: unknown; name: string; slug: string } | null }>("category", "name slug")
      .select("name image images category price stock")
      .lean(),
  ]);

  const categoryById = new Map(categories.map((category) => [String(category._id), category]));
  const categoryMeta = new Map(
    categories.map((category) => {
      const parent = category.parent ? categoryById.get(String(category.parent)) : undefined;
      return [
        String(category._id),
        {
          name: category.name,
          slug: category.slug,
          superSlug: parent?.slug ?? null,
        },
      ];
    }),
  );

  const sorted = products
    .map((product) => {
      const cat = product.category;
      const meta = cat ? categoryMeta.get(String(cat._id)) : undefined;
      return {
        product,
        categoryName: meta?.name ?? cat?.name ?? "Uncategorised",
        categorySlug: meta?.slug ?? cat?.slug ?? "",
        superSlug: meta?.superSlug ?? null,
      };
    })
    .sort(
      (a, b) =>
        categoryRank(a.categorySlug, a.superSlug) - categoryRank(b.categorySlug, b.superSlug) ||
        a.categoryName.localeCompare(b.categoryName) ||
        a.product.name.localeCompare(b.product.name),
    );

  const rows: PriceEntryProduct[] = sorted.map(({ product, categoryName }) => ({
    id: String(product._id),
    name: product.name,
    image: resolveProductImage(
      product.images?.[0]?.thumbSrc || product.image || product.images?.[0]?.src || "",
    ),
    fullImage: resolveProductImage(
      product.images?.[0]?.src || product.image || product.images?.[0]?.thumbSrc || "",
    ),
    category: categoryName,
    price: product.price ?? null,
    stock: product.stock ?? 0,
  }));

  return (
    <>
      <PageHeader
        title="Price & quantity entry"
        description="Type prices and quantities straight into the grid. Each cell saves automatically when you pause or leave it."
        breadcrumbs={[{ label: "Catalog" }, { label: "Price & quantity" }]}
      />
      <PageBody>
        <PriceEntryGrid products={rows} currencySymbol={general.currencySymbol} />
      </PageBody>
    </>
  );
}
