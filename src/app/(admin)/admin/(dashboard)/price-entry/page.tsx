import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { PriceEntryGrid } from "@/components/admin/catalog/PriceEntryGrid";
import { guardPage } from "@/lib/admin/page-guard";
import { getSetting } from "@/lib/admin/settings";
import { categoryRank, sortCategoriesByPriority } from "@/lib/admin/category-priority";
import { connectToDatabase } from "@/lib/mongodb";
import { Category } from "@/models/Category";
import { Product } from "@/models/Product";
import { resolveProductImage } from "@/lib/product-image";
import type {
  PriceEntryCategoryOption,
  PriceEntryProduct,
  PriceEntrySuperCategoryOption,
} from "@/lib/admin/price-entry";

export const metadata = { title: "Price & quantity entry" };

export default async function PriceEntryPage() {
  await guardPage("price_entry:read");
  await connectToDatabase();

  const [general, categories, products] = await Promise.all([
    getSetting("general"),
    Category.find({}).select("name slug parent order").lean(),
    Product.find({ publishStatus: { $ne: "archived" } })
      .populate<{ category: { _id: unknown; name: string; slug: string } | null }>("category", "name slug")
      .select("name image images category price stock")
      .lean(),
  ]);

  const categoryById = new Map(categories.map((category) => [String(category._id), category]));
  const categoryMeta = new Map(
    categories.map((category) => {
      const parent = category.parent ? categoryById.get(String(category.parent)) : undefined;
      const superCategoryId = category.parent ? String(category.parent) : String(category._id);
      return [
        String(category._id),
        {
          id: String(category._id),
          name: category.name,
          slug: category.slug,
          order: category.order ?? 0,
          superCategoryId,
          superSlug: parent?.slug ?? null,
        },
      ];
    }),
  );

  const productCountByCategory = new Map<string, number>();
  for (const product of products) {
    if (!product.category) continue;
    const categoryId = String(product.category._id);
    productCountByCategory.set(categoryId, (productCountByCategory.get(categoryId) ?? 0) + 1);
  }

  const parentCategoryIds = new Set(
    categories
      .map((category) => (category.parent ? String(category.parent) : null))
      .filter((id): id is string => Boolean(id)),
  );

  const superCategories: PriceEntrySuperCategoryOption[] = categories
    .filter((category) => !category.parent)
    .slice()
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name))
    .map((category) => ({ id: String(category._id), name: category.name }));

  const flatCategories: PriceEntryCategoryOption[] = sortCategoriesByPriority(
    categories
      .filter(
        (category) =>
          !parentCategoryIds.has(String(category._id)) ||
          (productCountByCategory.get(String(category._id)) ?? 0) > 0,
      )
      .map((category) => {
        const meta = categoryMeta.get(String(category._id));
        return {
          id: String(category._id),
          name: category.name,
          slug: category.slug,
          order: category.order ?? 0,
          superSlug: meta?.superSlug ?? null,
          superCategoryId: meta?.superCategoryId ?? String(category._id),
        };
      }),
  ).map(({ id, name, superCategoryId }) => ({ id, name, superCategoryId }));

  const sorted = products
    .map((product) => {
      const cat = product.category;
      const meta = cat ? categoryMeta.get(String(cat._id)) : undefined;
      return {
        product,
        categoryName: meta?.name ?? cat?.name ?? "Uncategorised",
        categoryId: meta?.id ?? (cat ? String(cat._id) : ""),
        categorySlug: meta?.slug ?? cat?.slug ?? "",
        superCategoryId: meta?.superCategoryId ?? "",
        superSlug: meta?.superSlug ?? null,
      };
    })
    .sort(
      (a, b) =>
        categoryRank(a.categorySlug, a.superSlug) - categoryRank(b.categorySlug, b.superSlug) ||
        a.categoryName.localeCompare(b.categoryName) ||
        a.product.name.localeCompare(b.product.name),
    );

  const rows: PriceEntryProduct[] = sorted.map(
    ({ product, categoryName, categoryId, superCategoryId }) => ({
      id: String(product._id),
      name: product.name,
      image: resolveProductImage(
        product.images?.[0]?.thumbSrc || product.image || product.images?.[0]?.src || "",
      ),
      fullImage: resolveProductImage(
        product.images?.[0]?.src || product.image || product.images?.[0]?.thumbSrc || "",
      ),
      category: categoryName,
      categoryId,
      superCategoryId,
      price: product.price ?? null,
      stock: product.stock ?? 0,
    }),
  );

  return (
    <>
      <PageHeader
        title="Price & quantity entry"
        description="Type prices and quantities straight into the grid. Each cell saves automatically when you pause or leave it."
        breadcrumbs={[{ label: "Catalog" }, { label: "Price & quantity" }]}
      />
      <PageBody>
        <PriceEntryGrid
          products={rows}
          superCategories={superCategories}
          categories={flatCategories}
          currencySymbol={general.currencySymbol}
        />
      </PageBody>
    </>
  );
}
