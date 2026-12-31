/**
 * Data for the marketplace showcase that sits under the hero: a category
 * sidebar, three "Frequently searched" product cards and a promo carousel.
 *
 * Everything is data-driven from this file plus the live catalogue, so the
 * shopkeeper can swap copy, images and links without touching components.
 * Icons are stored as names and resolved against the lucide map in
 * `components/home/marketplace/icons.ts` — add a name there to use a new icon.
 */

export type ShowcaseLink = { label: string; href: string; icon: string };

export type ShowcaseCategoryItem = {
  id: string;
  label: string;
  icon: string;
  href: string;
};

export type ShowcaseFrequentItem = {
  term: string;
  /** Line shown under the heading, e.g. what the shopper actually typed. */
  label: string;
  image: string;
  alt: string;
  href: string;
};

export type ShowcasePromoTag = { label: string; icon: string };

export type ShowcasePromoSlide = {
  id: string;
  headline: string;
  tags: ShowcasePromoTag[];
  image: string;
  alt: string;
  ctaLabel: string;
  ctaHref: string;
  /** CSS gradient built from the site's own navy/royal-blue/amber palette. */
  gradient: string;
  /**
   * Pool of real product photos to rotate through instead of the single `image`
   * (the "Solar essentials" slide). The carousel advances one product per tick.
   */
  images?: string[];
};

/** A real catalogue product used by the cards and the carousel. */
export type ShowcaseProduct = {
  id: string;
  name: string;
  slug: string;
  image: string;
  categoryName: string;
  categorySlug: string;
};

export type ShowcaseQuickAction = {
  id: string;
  icon: string;
  label: string;
  href: string;
};

export type MarketplaceShowcaseData = {
  topBar: { title: string; links: ShowcaseLink[] } | null;
  categories: ShowcaseCategoryItem[];
  frequentlySearched: ShowcaseFrequentItem[];
  promoSlides: ShowcasePromoSlide[];
  quickActions: ShowcaseQuickAction[];
};

/** Icon per category slug, falling back to the generic package icon. */
const CATEGORY_ICONS: Record<string, string> = {
  accessories: "layers",
  audio: "volume-2",
  "integrated-circuits": "cpu",
  resistors: "zap",
  transistors: "cpu",
  capacitors: "battery-charging",
  "diodes-rectifiers": "zap",
  inductors: "gauge",
  "home-appliances": "cooking-pot",
  "solar-system": "sun",
  "solar-panels": "sun",
  "solar-batteries": "battery-charging",
  "charge-controllers": "gauge",
  "solar-inverters": "zap",
  "solar-lighting": "lightbulb",
  "solar-accessories": "wrench",
  electronics: "cpu",
  "sensors-modules": "scan-search",
  "microcontrollers-boards": "cpu",
  "motors-pumps": "fan",
  displays: "monitor",
  "tools-equipment": "wrench",
  inverters: "zap",
  batteries: "battery-charging",
  lighting: "lightbulb",
  "water-heating": "droplets",
  igbts: "cpu",
  "logic-ics": "cpu",
  mosfets: "cpu",
  "memory-ics": "cpu",
  "optoelectronics-sensors": "lightbulb",
  potentiometers: "gauge",
  switches: "toggle-left",
  "voltage-regulators": "zap",
};

/** How many products feed the paged "Frequently searched" card group. */
const FREQUENT_MAX_ITEMS = 12;

/**
 * Fallback search terms when the catalogue cannot supply real products, so the
 * cards are never empty.
 */
const FREQUENT_FALLBACKS: ShowcaseFrequentItem[] = [
  {
    term: "Solar Panel",
    label: "Monocrystalline 620W panel",
    image: "/images/products/monocrystalline-panel.jpg",
    alt: "Monocrystalline solar panel",
    href: "/search?q=solar%20panel",
  },
  {
    term: "Lithium Battery",
    label: "LiFePO4 48V / 4800Wh",
    image: "/images/products/lithium-battery.jpg",
    alt: "Lithium battery pack",
    href: "/search?q=lithium%20battery",
  },
  {
    term: "Hybrid Inverter",
    label: "Solar inverter with charger",
    image: "/images/products/hybrid-inverter.jpg",
    alt: "Hybrid solar inverter",
    href: "/search?q=inverter",
  },
];

/**
 * Promo carousel slides. Gradients come from the brand palette. The first slide
 * rotates through real product photos taken from `products`.
 */
function promoSlides(products: ShowcaseProduct[]): ShowcasePromoSlide[] {
  const rotating = products.map((product) => product.image);
  return [
    {
      id: "solar-essentials",
      headline: "Solar essentials in stock",
      tags: [
        { label: "Wholesale pricing", icon: "badge-percent" },
        { label: "Kigali delivery", icon: "truck" },
      ],
      image: rotating[0] ?? "/images/products/monocrystalline-panel.jpg",
      alt: rotating.length ? "Featured product" : "Solar panel close-up",
      ctaLabel: "Shop the range",
      ctaHref: "/category/solar-panels",
      gradient: "linear-gradient(135deg, #0a0a0a 0%, #ff6b1a 100%)",
      images: rotating,
    },
    {
      id: "power-stations",
      headline: "Power stations ready to ship",
      tags: [
        { label: "New arrivals", icon: "sparkles" },
        { label: "Ready stock", icon: "package-check" },
      ],
      image: "/images/products/portable-power-station.jpg",
      alt: "Portable power station",
      ctaLabel: "Explore now",
      ctaHref: "/category/solar-batteries",
      gradient: "linear-gradient(135deg, #111111 0%, #1a1a1a 45%, #ff6b1a 100%)",
    },
    {
      id: "installer-kits",
      headline: "Installer kits and cables",
      tags: [
        { label: "Bulk pricing", icon: "layers" },
        { label: "Fast pickup", icon: "store" },
      ],
      image: "/images/products/solar-cable.jpg",
      alt: "Solar cable and connectors",
      ctaLabel: "Browse kits",
      ctaHref: "/category/solar-accessories",
      gradient: "linear-gradient(135deg, #0a0a0a 0%, #c65310 100%)",
    },
  ];
}

/** Turns a real product into a "Frequently searched" card. */
function frequentFromProduct(product: ShowcaseProduct): ShowcaseFrequentItem {
  return {
    term: product.categoryName || product.name,
    label: product.name,
    image: product.image,
    alt: product.name,
    href: `/search?q=${encodeURIComponent(product.name)}`,
  };
}

/**
 * Builds the section data from the live catalogue.
 *
 * The sidebar shows every active category the navigation shows, in the same
 * order. The cards and the rotating promo image come from real products drawn
 * from the live catalogue.
 */
export type ShowcaseCategoryInput = {
  id: string;
  name: string;
  slug: string;
};

export function buildMarketplaceShowcase({
  storeName,
  whatsappNumber,
  categories,
  products,
}: {
  storeName: string;
  whatsappNumber: string | null;
  categories: ShowcaseCategoryInput[];
  products: ShowcaseProduct[];
}): MarketplaceShowcaseData {
  const sidebarCategories = categories
    .filter((category) => Boolean(category.slug))
    .map((category) => ({
      id: category.id,
      label: category.name,
      icon: CATEGORY_ICONS[category.slug] ?? "package",
      href: `/category/${category.slug}`,
    }));

  const quickActions: ShowcaseQuickAction[] = [
    {
      id: "chat",
      icon: "message-circle",
      label: "Chat with us on WhatsApp",
      href: whatsappNumber
        ? `https://wa.me/${whatsappNumber.replace(/[^\d]/g, "")}`
        : "/contact",
    },
    {
      id: "search",
      icon: "scan-search",
      label: "Search products",
      href: "/search",
    },
  ];

  // Real products for the cards; the fallbacks keep them filled if the
  // catalogue has no photographed product to offer.
  const pool = products.filter((product) => product.image);
  const frequentlySearched = pool.length
    ? pool.slice(0, FREQUENT_MAX_ITEMS).map((product) => frequentFromProduct(product))
    : FREQUENT_FALLBACKS;

  return {
    topBar: {
      title: `Welcome to ${storeName}`,
      links: [
        { label: "Request for Quotation", href: "/contact", icon: "file-text" },
        { label: "Fast customization", href: "/contact", icon: "zap" },
      ],
    },
    categories: [
      { id: "all", label: "Categories for you", icon: "star", href: "/categories" },
      ...sidebarCategories,
    ],
    frequentlySearched,
    promoSlides: promoSlides(pool),
    quickActions,
  };
}