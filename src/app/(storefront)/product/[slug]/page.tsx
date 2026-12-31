import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { isValidObjectId } from "mongoose";
import { ProductAssurances } from "@/components/product/ProductAssurances";
import { ProductBackButton } from "@/components/product/ProductBackButton";
import { ProductBuyBox } from "@/components/product/ProductBuyBox";
import { ProductDetails } from "@/components/product/ProductDetails";
import { ProductGallery } from "@/components/product/ProductGallery";
import { CurrencySelector } from "@/components/currency/CurrencySelector";
import { RelatedProducts } from "@/components/product/RelatedProducts";
import { RecentlyViewed } from "@/components/product/RecentlyViewed";
import { ProductViewTracker } from "@/components/product/ProductViewTracker";
import { JsonLd } from "@/components/seo/JsonLd";
import { getSetting } from "@/lib/admin/settings";
import { resolveStoreCurrency } from "@/lib/calculator";
import {
  getProductBySlugOrId,
  getProductRedirect,
  getProductReviews,
  getProductSlugs,
  getRelatedProducts,
  getSiteContent,
} from "@/lib/data";
import { buildBreadcrumbList } from "@/lib/jsonld/breadcrumb";
import { buildProductJsonLd } from "@/lib/jsonld/product";
import { getStoreIdentity } from "@/lib/jsonld/store";
import { pageMetadata } from "@/lib/seo/metadata";
import { priceString, seoTitle } from "@/lib/seo/text";
import { absoluteUrl, toAbsoluteUrl } from "@/lib/site";
import { buildWhatsAppLink } from "@/lib/whatsapp";
import type { Product } from "@/types";

type ProductPageProps = {
  params: Promise<{ slug: string }>;
};

export const instant = false;

export async function generateStaticParams() {
  const slugs = await getProductSlugs();
  // Cache Components requires at least one param so the route can be
  // validated at build time. On a fresh store with no products yet, return a
  // placeholder that resolveProduct() turns into a 404; real slugs are still
  // prerendered once products exist.
  if (slugs.length === 0) return [{ slug: "__no-products-yet__" }];
  return slugs.map((slug) => ({ slug }));
}

async function resolveProduct(slug: string): Promise<Product | null> {
  const product = await getProductBySlugOrId(slug);
  if (product) {
    if (isValidObjectId(slug) && slug !== product.slug) {
      permanentRedirect(`/product/${product.slug}`);
    }
    return product;
  }

  const target = await getProductRedirect(slug);
  if (target) permanentRedirect(`/product/${target}`);
  return null;
}

function initialVariant(product: Product) {
  return (
    product.variants.find((variant) => variant.isDefault) ??
    product.variants.find((variant) => variant.stock > 0) ??
    product.variants[0] ??
    null
  );
}

function initialPrice(product: Product): number | null {
  const variant = initialVariant(product);
  const quote = variant ? product.variantPricing?.[variant.sku] : product.pricing;
  return quote?.effectivePrice ?? variant?.price ?? product.price;
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await resolveProduct(slug);

  if (!product) {
    notFound();
  }

  const image = product.images[0]?.src ?? product.image;
  const general = await getSetting("general");
  const price = initialPrice(product);
  return pageMetadata({
    title: seoTitle(product.seoTitle || product.pageTitle, product.name),
    description: product.shortDescription || product.description,
    path: `/product/${product.slug}`,
    image,
    imageAlt: product.images[0]?.alt ?? product.name,
    ogType: "product",
    noindex: product.noindex,
    ...(price != null
      ? {
          price: {
            amount: priceString(price),
            currency: resolveStoreCurrency(general.currency),
          },
        }
      : {}),
  });
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = await resolveProduct(slug);

  if (!product) notFound();

  const [reviewPage, relatedProducts, store, shipping, personalization, siteContent] =
    await Promise.all([
      getProductReviews(product.id, 1, 6),
      getRelatedProducts(product.id, product.category.slug, product.relatedProductIds),
      getStoreIdentity(),
      getSetting("shipping"),
      getSetting("personalization"),
      getSiteContent(),
    ]);

  const productUrl = toAbsoluteUrl(`/product/${product.slug}`);
  const productSchema = buildProductJsonLd({
    product,
    store,
    reviews: reviewPage.items,
    ratingVisible: product.ratingCount > 0 && product.ratingAverage > 0,
    shippingZones: shipping.zones,
  });
  const breadcrumb = buildBreadcrumbList([
    { name: "Home", url: absoluteUrl("/") },
    { name: product.category.name, url: toAbsoluteUrl(`/category/${product.category.slug}`) },
    { name: product.name, url: productUrl },
  ]);

  const quoteMessage = `Hello ${store.name}, I'd like the current price and availability for ${product.name} (${productUrl}).`;
  const quoteHref =
    buildWhatsAppLink(store.whatsappNumber ?? store.telephone, quoteMessage) ??
    `/contact?product=${encodeURIComponent(product.slug)}`;
  const productReference = (product.mpn || product.id.slice(-8) || product.slug.slice(0, 8))
    .toUpperCase();

  return (
    <div className="bg-[#eef1f5] pb-16 pt-5 lg:pb-20 lg:pt-8">
      <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
        <JsonLd data={productSchema} />
        <JsonLd data={breadcrumb} />
        <ProductViewTracker productId={product.id} />

        <div className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-3 sm:mb-6 sm:gap-x-6">
          <ProductBackButton fallbackHref={`/category/${product.category.slug}`} />
          <nav
            aria-label="Breadcrumb"
            className="flex min-h-[44px] min-w-0 flex-1 flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[13px] leading-6 text-muted sm:text-[14px]"
          >
            <Link href="/" className="transition-colors hover:text-ink">
              Home
            </Link>
            <span className="text-[#94a3b8]" aria-hidden="true">
              /
            </span>
            <Link
              href={`/category/${product.category.slug}`}
              className="transition-colors hover:text-ink"
            >
              {product.category.name}
            </Link>
            <span className="text-[#94a3b8]" aria-hidden="true">
              /
            </span>
            <span
              className="max-w-[220px] truncate font-medium text-ink sm:max-w-[440px]"
              aria-current="page"
            >
              {product.name}
            </span>
          </nav>
          <div className="ml-auto flex h-11 shrink-0 items-center rounded-[8px] border border-white/80 bg-white/55 px-4 shadow-[0_10px_28px_-18px_rgba(11,31,58,0.45),inset_0_1px_0_rgba(255,255,255,0.95)] backdrop-blur-xl [&_ul]:left-auto [&_ul]:right-0">
            <CurrencySelector codes={siteContent.header.currencies} />
          </div>
        </div>

        <article className="border border-line bg-white p-5 shadow-[0_18px_50px_-32px_rgba(11,31,58,0.35)] sm:p-8 lg:p-10">
          <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line pb-5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <span className="font-mono text-[12px] font-semibold uppercase tracking-[0.14em] text-amber-ink">
                Product sheet
              </span>
              <span className="h-4 w-px bg-line" aria-hidden="true" />
              <Link
                href={`/category/${product.category.slug}`}
                className="text-[12px] font-semibold uppercase tracking-[0.1em] text-navy transition-colors hover:text-brand"
              >
                {product.category.name}
              </Link>
              {product.brand ? (
                <>
                  <span className="h-4 w-px bg-line" aria-hidden="true" />
                  <span className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">
                    {product.brand}
                  </span>
                </>
              ) : null}
            </div>
            <p className="font-mono text-[12px]! uppercase tracking-[0.1em]! text-muted">
              Ref. {productReference}
            </p>
          </header>

          <div className="grid gap-8 pt-6 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:gap-12 lg:pt-8 xl:gap-14">
            <ProductGallery images={product.images} productName={product.name} />
            <ProductBuyBox
              product={product}
              quoteHref={quoteHref}
              contactPhone={store.telephone || undefined}
              contactEmail={store.email || undefined}
              deliveryNote={shipping.shippingNote}
              paymentLabels={Object.entries(shipping.payments)
                .filter(([, value]) => value === true)
                .map(([key]) => ({ mtnMomo: "MTN MoMo", airtelMoney: "Airtel Money", cashOnDelivery: "Cash on delivery", bankTransfer: "Bank transfer", card: "Card" }[key] ?? key))}
            />
          </div>

          <ProductAssurances
            badges={shipping.trustBadges}
            shippingNote={shipping.shippingNote}
          />

          <ProductDetails
            product={product}
            initialReviews={reviewPage.items}
            initialReviewTotal={reviewPage.total}
            customerId={null}
            customerName={null}
            autoPublish={personalization.questions.autoPublish}
            shippingNote={shipping.shippingNote}
            supportPhone={store.telephone || undefined}
            supportEmail={store.email || undefined}
          />

          <RelatedProducts
            products={relatedProducts}
            categorySlug={product.category.slug}
            categoryName={product.category.name}
          />

          <RecentlyViewed excludeProductId={product.id} />
        </article>
      </div>
    </div>
  );
}
