import { Fragment, Suspense } from "react";
import { BestSelling } from "@/components/home/BestSelling";
import { Categories } from "@/components/home/Categories";
import { Clients } from "@/components/home/Clients";
import { Featured } from "@/components/home/Featured";
import { InStock } from "@/components/home/InStock";
import { LandingHero } from "@/components/home/LandingHero";
import { Meet } from "@/components/home/Meet";
import { PromoSlot } from "@/components/home/PromoSlot";
import { TrustSection } from "@/components/home/TrustSection";
import { JsonLd } from "@/components/seo/JsonLd";
import { Skeleton } from "@/components/ui/Skeleton";
import { Reveal } from "@/components/ui/Reveal";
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
  ] = await Promise.all([
      getAllCategories(),
      getDynamicFeaturedProducts(),
      getActiveCampaignDisplay(),
      getStoreIdentity(),
      // The Best Selling section is branded for Solar System, so its rotating
      // pool is drawn from the Solar System tree.
      getDynamicSolarSystemBestSellers(),
      getSearchSuggestionProductNames(12),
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
      <Reveal key="promos" delay={40}>
        <Suspense fallback={<PromoSlotSkeleton />}>
          <PromoSlot />
        </Suspense>
      </Reveal>
    ),
    categories: (
      <Reveal key="categories" className="pt-3" delay={60}>
        <Categories categories={categories} />
      </Reveal>
    ),
    bestSelling: (
      <Reveal key="bestSelling" delay={40}>
        <BestSelling
          content={content.bestSelling}
          products={solarBestSellers}
          solarCategories={solarCategories}
        />
      </Reveal>
    ),
    featured: (
      <Reveal key="featured" delay={40}>
        <Featured
          content={featuredContent}
          products={featured}
          electronicsCategories={electronicsCategories}
        />
      </Reveal>
    ),
    inStock: (
      <Reveal key="inStock" delay={40}>
        <InStock title="Explore Products" />
      </Reveal>
    ),
    meet: (
      <Reveal key="meet" delay={40}>
        <Meet meet={content.meet} campaign={campaign} />
      </Reveal>
    ),
    clients: (
      <Reveal key="clients" delay={40}>
        <Clients clients={content.clients} />
      </Reveal>
    ),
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
          {sections[section] ?? null}
        </Fragment>
      ))}
    </div>
  );
}

/** Placeholder that keeps the slot's height while the cookie is read. */
function PromoSlotSkeleton() {
  return (
    <div className="container-page py-5 lg:py-6" aria-hidden="true">
      <Skeleton className="mb-3 h-[42px] rounded-full" />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-[22%_repeat(3,minmax(0,1fr))_1.5fr] lg:gap-4">
        <div className="h-[380px] overflow-hidden rounded-full border border-line bg-white p-4 md:col-span-2 lg:col-span-1">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="mt-4 h-[210px] w-full" />
          <Skeleton className="mt-4 h-5 w-4/5" />
          <Skeleton className="mt-2 h-3.5 w-3/5" />
        </div>
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="h-[380px] overflow-hidden rounded-full border border-line bg-white p-4">
            <Skeleton className="h-[210px] w-full" />
            <Skeleton className="mt-4 h-4 w-5/6" />
            <Skeleton className="mt-2 h-4 w-1/2" />
            <Skeleton className="mt-5 h-8 w-28 rounded-full" />
          </div>
        ))}
        <div className="h-[380px] overflow-hidden rounded-full border border-line bg-white p-4">
          <Skeleton className="h-5 w-1/2" />
          <div className="mt-4 space-y-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-9 w-full" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
