import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { StockRegister } from "@/components/admin/stock/StockRegister";
import { guardPage } from "@/lib/admin/page-guard";
import { getSetting } from "@/lib/admin/settings";
import {
  stockRowFromProduct,
  type StockProductSource,
} from "@/lib/admin/stock-server";
import type { StockCategoryOption, StockRow } from "@/lib/admin/stock";
import { connectToDatabase } from "@/lib/mongodb";
import { Category } from "@/models/Category";
import { Product } from "@/models/Product";

export const metadata = { title: "Stock register" };

export default async function StockPage() {
  await guardPage("stock:read");
  await connectToDatabase();

  const [general, categories, products] = await Promise.all([
    getSetting("general"),
    Category.find({}).select("name slug parent order").lean(),
    Product.find({})
      .select(
        "name slug sku category publishStatus stock unit lowStockThreshold costPrice price supplier location stockNote image images.src updatedAt",
      )
      .lean(),
  ]);

  const categoryById = new Map(categories.map((category) => [String(category._id), category]));
  const categoryLite = new Map(
    categories.map((category) => [
      String(category._id),
      { id: String(category._id), name: category.name, slug: category.slug },
    ]),
  );

  const categoryOptions: StockCategoryOption[] = categories
    .map((category) => ({
      id: String(category._id),
      name: category.name,
      parentName: category.parent ? categoryById.get(String(category.parent))?.name ?? null : null,
    }))
    .sort(
      (a, b) =>
        (a.parentName ?? "").localeCompare(b.parentName ?? "") || a.name.localeCompare(b.name),
    );

  const rows: StockRow[] = products
    .map((product) => {
      const category = categoryLite.get(String(product.category)) ?? null;
      return stockRowFromProduct(product as unknown as StockProductSource, category);
    })
    .sort((a, b) => {
      const aArchived = a.publishStatus === "archived" ? 1 : 0;
      const bArchived = b.publishStatus === "archived" ? 1 : 0;
      return (
        aArchived - bArchived ||
        a.categoryName.localeCompare(b.categoryName) ||
        a.name.localeCompare(b.name)
      );
    });

  return (
    <>
      <PageHeader
        title="Stock register"
        description="Every item in the business — published, stock-only and archived — in one editable spreadsheet. Edit a cell and it saves when you leave it."
        breadcrumbs={[{ label: "Catalog" }, { label: "Stock register" }]}
      />
      <PageBody>
        <StockRegister
          initialRows={rows}
          categories={categoryOptions}
          currencySymbol={general.currencySymbol}
        />
      </PageBody>
    </>
  );
}
