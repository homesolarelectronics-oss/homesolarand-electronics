import { Fragment, Suspense } from "react";
import { BestSelling } from "@/components/home/BestSelling";
import { Categories } from "@/components/home/Categories";
import { Clients } from "@/components/home/Clients";
import { Featured } from "@/components/home/Featured";
import { HowItWorksSection } from "@/components/home/HowItWorksSection";
import { InventorySections } from "@/components/home/InventorySections";
import { MarketProductsSection } from "@/components/home/MarketProductsSection";
import { LandingHero } from "@/components/home/LandingHero";
import { Meet } from "@/components/home/Meet";
import { PromoSlot } from "@/components/home/PromoSlot";
import { QualityTagsSection } from "@/components/home/QualityTagsSection";
import { QuickActionsSection } from "@/components/home/QuickActionsSection";
import { QuoteCtaSection } from "@/components/home/QuoteCtaSection";
import { TrustSection } from "@/components/home/TrustSection";
import { JsonLd } from "@/components/seo/JsonLd";
import { getSetting } from "@/lib/admin/settings";
import {
  getActiveCampaignDisplay,
  getAllCategories,
  getDynamicFeaturedProducts,
  getDynamicSolarSystemBestSellers,
  getSearchSuggestionProductNames,
  getSiteContent,
} from "@/lib/data";
import { buildOrganization, buildStore, buildWebSite } from "@/lib/jsonld/organization";
import { getStoreIdentity } from "@/lib/jsonld/store";
import { pageMetadata } from "@/lib/seo/metadata";

export const instant = false;

export async function generateMetadata() {
  const [general, seo] = await Promise.all([getSetting("general"), getSetting("seo")]);
  return pageMetadata({
    title: general.tagline ? `${general.storeName} | ${general.tagline}` : general.storeName,
    description: seo.metaDescription,
    path: "/",
    image: seo.ogImage,
    imageAlt: general.storeName,
    noindex: !seo.indexable,
  });
}

export default async function HomePage() {
  const content = await getSiteContent();
  const [
    allCategories,
    featured,
    campaign,
    store,
    solarBestSellers,
    searchSuggestions,
    contact,
  ] = await Promise.all([
      getAllCategories(),
      getDynamicFeaturedProducts(),
      getActiveCampaignDisplay(),
      getStoreIdentity(),
      // The Best Selling section is branded for Solar System, so its rotating
      // pool is drawn from the Solar System tree.
      getDynamicSolarSystemBestSellers(),
      getSearchSuggestionProductNames(12),
      getSetting("contact"),
    ]);
  const categories = allCategories.filter((category) => category.showOnHome);
  const solarCategories = allCategories
    .filter((category) => category.parentSlug === "solar-system")
    .map((category) => ({ id: category.id, slug: category.slug, name: category.name }));
  // Electronics subcategories for the Featured panel (mirrors SolarBestSellingPanel).
  const electronicsCategories = allCategories
    .filter((category) => category.parentSlug === "electronics")
    .map((category) => ({ id: category.id, slug: category.slug, name: category.name }));
  // The Featured banner is branded for Electronics, so its background follows
  // the live category image from the catalogue (admin edits flow through).
  const electronicsCategoryImage = allCategories.find((category) => category.slug === "electronics")?.image;
  const featuredContent = electronicsCategoryImage
    ? {
        ...content.featured,
        banner: { ...content.featured.banner, image: electronicsCategoryImage },
      }
    : content.featured;
  const marketProducts = [...featured, ...solarBestSellers]
    .filter((product, index, list) => list.findIndex((item) => item.id === product.id) === index)
    .slice(0, 7);

  const sections = {
    hero: (
      <LandingHero
        key="hero"
        hero={content.hero}
        searchPlaceholder={content.header.searchPlaceholder}
        searchSuggestions={searchSuggestions}
        searchEnabled={content.header.searchEnabled}
      />
    ),
    // The promotional sale strip has been retired from the homepage.
    sale: null,
    promos: (
      // The marketplace showcase now fetches its data from an API route
      // so the page can be statically generated while the showcase stays dynamic.
      <Suspense key="promos" fallback={<PromoSlotSkeleton />}>
        <PromoSlot />
      </Suspense>
    ),
    categories: (
      <div key="categories" className="pt-3">
        <Categories categories={categories} />
      </div>
    ),
    bestSelling: (
      <BestSelling
        key="bestSelling"
        content={content.bestSelling}
        products={solarBestSellers}
        solarCategories={solarCategories}
      />
    ),
    featured: (
      <Featured
        key="featured"
        content={featuredContent}
        products={featured}
        electronicsCategories={electronicsCategories}
      />
    ),
    inStock: <InventorySections key="inStock" />,
    meet: <Meet key="meet" meet={content.meet} campaign={campaign} />,
    clients: <Clients key="clients" clients={content.clients} />,
  };

  return (
    <div>
      <JsonLd data={buildOrganization(store)} />
      <JsonLd data={buildWebSite(store)} />
      <JsonLd data={buildStore(store)} />
      {content.sectionOrder.map((section) => (
        <Fragment key={section}>
          {section === "inStock" ? (
            <TrustSection
              logo={content.header.logo}
              brandName={store.name}
              badges={content.settings.trustBadges}
            />
          ) : null}
          {section === "meet" ? (
            <>
              <MarketProductsSection products={marketProducts} />
              <HowItWorksSection />
              <QuickActionsSection />
              <QuoteCtaSection
                whatsappNumber={contact.whatsappNumber}
                phone={contact.primaryPhone}
              />
            </>
          ) : null}
          {sections[section] ?? null}
        </Fragment>
      ))}
      <QualityTagsSection />
    </div>
  );
}

/** Placeholder that keeps the slot's height while the cookie is read. */
function PromoSlotSkeleton() {
  return (
    <div className="container-page py-5 lg:py-6" aria-hidden="true">
      <div className="mb-3 h-[42px] animate-pulse rounded-[8px] bg-tile" />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-[22%_repeat(3,minmax(0,1fr))_1.5fr] lg:gap-4">
        <div className="h-[380px] animate-pulse rounded-[12px] bg-tile md:col-span-2 lg:col-span-1" />
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="h-[380px] animate-pulse rounded-[12px] bg-tile" />
        ))}
        <div className="h-[380px] animate-pulse rounded-[12px] bg-tile" />
      </div>
    </div>
  );
}
