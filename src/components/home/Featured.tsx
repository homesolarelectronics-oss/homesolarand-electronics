import { ElectronicsFeaturedPanel, type ElectronicsCategoryLink } from "@/components/home/ElectronicsFeaturedPanel";
import { SectionTitleBand } from "@/components/home/SectionTitleBand";
import type { Product, SiteContentData } from "@/types";

export function Featured({
  content,
  products,
  electronicsCategories,
}: {
  content: SiteContentData["featured"];
  products: Product[];
  electronicsCategories: ElectronicsCategoryLink[];
}) {
  return (
    <section id="featured" className="pt-10 lg:pt-[30px]">
      <SectionTitleBand>{content.title}</SectionTitleBand>
      <div className="mt-4 w-full px-0 lg:px-10">
        <ElectronicsFeaturedPanel
          banner={content.banner}
          categories={electronicsCategories}
          initialProducts={products}
        />
      </div>
    </section>
  );
}
