import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";
import sharp from "sharp";
import { v2 as cloudinary } from "cloudinary";
import { Category } from "../src/models/Category";
import { Product } from "../src/models/Product";

dotenv.config({ path: ".env.local" });

/**
 * Imports the audited product catalogue
 * ("dataset/product_catalog_batches_1_25.csv" + "dataset/images/") into the
 * storefront database.
 *
 * - 236 CSV rows become 185 active products; duplicate rows become gallery
 *   images, duplicate primary capacitor rows are merged, and the single
 *   duplicate_drop row is ignored.
 * - Only the 235 referenced images are uploaded to Cloudinary under
 *   solarhome/products; the unreferenced dataset images are never touched.
 * - Every product is seeded with price=null ("Price on request") and stock=0
 *   ("Out of stock"), ready for the shop to fill prices and stock manually.
 *   Re-running --force refreshes catalogue content/images but preserves any
 *   price and stock already set in the shop.
 * - "motors-drivers" is filed under the existing motors-pumps category,
 *   Power Supplies is created under Electronics for the two electronic power
 *   products, and the portable solar kit is filed under Solar Panels.
 *
 * Run with: npx tsx scripts/import-product-catalogue.ts [--force]
 * (dry-run by default; pass --force to upload images and write to MongoDB)
 */

const CSV_PATH = path.join("dataset", "product_catalog_batches_1_25.csv");
const IMAGE_DIR = path.join("dataset", "images");
const CATEGORY_IMAGE_DIR = path.join("public", "images", "categories");
const CLOUDINARY_FOLDER = "solarhome/products";
const SOURCE_TAG = "catalogue";
const APPLY = process.argv.includes("--force");
const DRY_RUN = !APPLY;
const REPORT_PATH = DRY_RUN
  ? "/tmp/opencode/catalogue-import-report-dry-run.json"
  : "/tmp/opencode/catalogue-import-report.json";

const PRIMARY_STATUSES = new Set(["mapped", "mapped_verify", "mapped_verify_cat"]);
const GALLERY_STATUSES = new Set(["mapped_dup", "mapped_dup_view", "mapped_dup_graphic"]);
const DROP_STATUSES = new Set(["duplicate_drop"]);

const EXPECTED_PRODUCTS = 185;
const EXPECTED_IMAGES = 235;
const EXPECTED_DUPLICATE_DROP = 1;

const NEW_CATEGORY = {
  name: "Power Supplies",
  slug: "power-supplies",
  description:
    "DC-DC converters, power inverters and bench power modules for powering, converting and testing electronics.",
  showOnHome: true,
  order: 220,
  parentSlug: "electronics",
  accent: "#0e7490",
};

/** Products whose CSV category needs a deliberate routing decision. */
const CATEGORY_OVERRIDES = new Map<string, string>([
  ["portable solar panel & charge controller kit", "solar-panels"],
]);

/**
 * Duplicate/gallery rows whose names are too different from the primary
 * product to resolve by exact or parenthesis-stripped name matching.
 */
const GALLERY_TARGET_OVERRIDES: Record<string, string> = {
  "a8kv61q4clcnhjng9eh7.webp": "Bonio B22 Wireless Neckband Earphones",
  "fnqmqtlfx44hd8jmretp.webp": "LP-Y100 Portable Bluetooth Speaker",
  "lsbz7taj9e0m4qfowqrp.webp": "Airstar Hair Clipper Kit",
  "ttquuzjcklodpfqsrpno.webp": "Airstar Hair Clipper Kit",
  "tck4v6s2k3utfdiffvbo.webp": "Siltron KW-1611 6.5\" Dual Cone Car Speaker",
  "xaemac27p8paoxtdwozk.webp": "Electric Soldering Iron (Blister Pack)",
  "xwzbbphmww6cowl40qmq.webp": "EARNMee 60A MPPT Solar Charge Controller",
  "zjt7z5qadxakeomrlt9z.webp": "Dianxin DX-219A 2.1 Channel Amplifier Board",
  "ny-0d8a0dc54cee4bd55a45.webp": "Open-Frame Spring-Return Solenoid Actuator",
  "ny-4aa4c8f317f8e81e709d.webp": "680uF 35V Radial Electrolytic Capacitor",
  "ny-93fdff060e883ba5aadf.webp": "680uF 35V Radial Electrolytic Capacitor",
  "lwavv4y67ilmspfikrgk.webp": "SKM9000 Dual Wireless Microphone System",
  "ny-2250e8763698870c2e76.webp": "KidsUNO Mini Meteorological Station Kit",
  "sr0uwojuapbqsydupqj8.webp": "Leoch / Helios Towers 4800Wh Rackmount Lithium Battery",
  "vsodeygct9dqtyswyzsl.webp": "Leoch / Helios Towers 4800Wh Rackmount Lithium Battery",
};

type CsvRow = Record<string, string>;

type SourceRow = {
  line: number;
  imageRef: string;
  name: string;
  categorySlug: string;
  description: string;
  specifications: string;
  status: string;
};

type ProductImageSource = {
  row: SourceRow;
  file: string;
  alt: string;
  role: "primary" | "gallery";
};

type ProductSeed = {
  sku: string;
  name: string;
  slug: string;
  categorySlug: string;
  description: string;
  shortDescription: string;
  specs: Array<{ label: string; value: string }>;
  brand: string;
  images: ProductImageSource[];
  primaryRows: SourceRow[];
};

type UploadedImage = {
  url: string;
  thumbUrl: string;
  publicId: string;
};

const clean = (value: unknown): string => String(value ?? "").replace(/\s+/g, " ").trim();

const cleanName = (value: string): string => clean(value).replace(/""/g, "\"");

const normalizeKey = (value: string): string => cleanName(value).toLowerCase();

const parseCsv = (input: string): CsvRow[] => {
  const text = input.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === "\"") {
        if (text[i + 1] === "\"") {
          field += "\"";
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === "\"") {
      quoted = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch !== "\r") {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  const nonEmpty = rows.filter((cells) => cells.some((cell) => cell.trim().length > 0));
  if (nonEmpty.length === 0) return [];
  const headers = nonEmpty[0].map((header) => header.trim());
  return nonEmpty.slice(1).map((cells) => {
    const result: CsvRow = {};
    headers.forEach((header, index) => {
      result[header] = cells[index] ?? "";
    });
    return result;
  });
};

const slugify = (value: string): string =>
  value
    .normalize("NFKD")
    .replace(/[^\x00-\x7F]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90)
    .replace(/-+$/g, "");

const stripInternalClauses = (sentence: string): string => {
  // Remove advisory/visual-QA clauses like "capacitance value cropped in photo"
  // or "with cropped spec sticker".
  let text = sentence.replace(/;\s*[^.]*\b(?:cropped in photo|verify|confirm|unverified)\b[^.]*\.?/gi, ".");
  text = text.replace(/\s+with cropped spec sticker\b/gi, "");
  // Remove parenthetical QA markers such as "(verify)" or "(unverified)".
  text = text.replace(/\s*\((?:verify|unverified|verify[^)]*)\)/gi, "");
  return clean(text);
};

const cleanDescription = (raw: string): string => {
  let text = clean(raw);
  // Protect dotted abbreviations so sentence splitting does not break them.
  text = text.replace(/\b(vs|e\.g|i\.e)\.\s+/gi, (_match, abbr: string) => `${abbr}\uE000 `);
  const sentences = text.split(/(?<=[.!?])\s+/);
  const kept: string[] = [];

  for (const original of sentences) {
    let sentence = original.trim();
    if (!sentence) continue;

    if (/^(Verify|Confirm|Record|Deduplicate|Align|Treat|Measure|Check|Inspect|Validate)\b/i.test(sentence)) {
      continue;
    }
    if (
      /\b(during QA|before listing|warrants authenticity|compliance checks|cannot be safely assigned|Sub-Batch\s+\d|truncated in)\b/i.test(
        sentence,
      )
    ) {
      continue;
    }
    if (/^(?:Image is|Photo is|Row truncated)\b/i.test(sentence)) continue;
    if (/;\s*(?:verify|confirm)\b/i.test(sentence)) continue;
    if (/\bstatus checks?\b/i.test(sentence)) continue;
    if (/^Non-medical disclaimer\.?$/i.test(sentence)) continue;

    sentence = stripInternalClauses(sentence).replace(/\uE000/g, ".");
    if (!sentence) continue;
    if (/\b(?:verify|unverified)\b/i.test(sentence)) continue;
    kept.push(sentence);
  }

  return clean(kept.join(" "));
};

const cleanSpecs = (raw: string): Array<{ label: string; value: string }> => {
  const specs: Array<{ label: string; value: string }> = [];
  const seen = new Set<string>();

  for (const chunk of raw.split(";")) {
    const part = chunk.trim();
    if (!part || !part.includes(":")) continue;
    const colonIndex = part.indexOf(":");
    const rawLabel = part.slice(0, colonIndex);
    const rawValue = part.slice(colonIndex + 1);
    let label = clean(rawLabel);
    let value = clean(rawValue);
    if (!label || !value) continue;

    const lowerLabel = label.toLowerCase();
    if (["category", "status", "action", "specs"].includes(lowerLabel)) continue;
    if (lowerLabel === "ratings" && !/^\d/.test(value)) continue;
    if (lowerLabel === "note" && /watermark|verify/i.test(value)) continue;
    if (/^(?:verify|unverified)(?:\s+(?:for region|actual ratings|authenticity|size\/sds|volume\/sds))?$/i.test(value)) {
      continue;
    }

    value = clean(
      value
        .replace(/\s*\((?:verify|unverified|verify[^)]*)\)/gi, "")
        .replace(/\s*\b(?:verify|unverified)\b\s*$/gi, ""),
    );
    if (!value || /^(?:verify|unverified)$/i.test(value)) continue;

    if (lowerLabel === "claimed") label = "Rated";
    if (lowerLabel === "displayed") label = "Rating";
    if (lowerLabel === "claims") label = "Features";
    if (label === "Qty") {
      const match = value.match(/^(\d+)\s+(?:views?|shown)$/i);
      if (match) value = match[1];
    }

    const key = `${label.toLowerCase()}\u0000${value.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    specs.push({ label, value });
  }

  return specs;
};

const mapCategorySlug = (seed: { name: string; categorySlug: string }): string => {
  const override = CATEGORY_OVERRIDES.get(normalizeKey(seed.name));
  if (override) return override;
  if (seed.categorySlug === "motors-drivers") return "motors-pumps";
  return seed.categorySlug;
};

const resolveImageFile = (ref: string): string => {
  const direct = path.join(IMAGE_DIR, ref);
  if (fs.existsSync(direct)) return path.basename(direct);

  // Two catalog refs carry a browser download suffix "(1)" but the dataset
  // stores the file without the suffix.
  const withoutSuffix = ref.replace(/\s*\(\d+\)(?=\.[a-z0-9]+$)/i, "");
  const fallback = path.join(IMAGE_DIR, withoutSuffix);
  if (fs.existsSync(fallback)) return path.basename(fallback);

  throw new Error(`Referenced image not found in ${IMAGE_DIR}: ${ref}`);
};

const makeShortDescription = (description: string): string => {
  if (description.length <= 220) return description;
  const cut = description.slice(0, 217);
  const lastSpace = cut.lastIndexOf(" ");
  return `${cut.slice(0, lastSpace > 140 ? lastSpace : 217).replace(/[.,;:]$/, "")}…`;
};

const escapeXml = (value: string): string => value.split("&").join("&amp;");

async function generateCategoryImages(seed: {
  name: string;
  slug: string;
  accent: string;
}): Promise<{ image: string; bannerImage: string }> {
  const imageFile = path.join(CATEGORY_IMAGE_DIR, `${seed.slug}.jpg`);
  const bannerFile = path.join(CATEGORY_IMAGE_DIR, `banner-${seed.slug}.jpg`);

  const card = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
  <rect width="800" height="800" fill="#f3f6fa"/>
  <rect x="30" y="30" width="740" height="740" fill="none" stroke="#e9edf3" stroke-width="6" rx="28"/>
  <circle cx="400" cy="330" r="150" fill="${seed.accent}" opacity="0.14"/>
  <circle cx="400" cy="330" r="150" fill="none" stroke="${seed.accent}" stroke-width="14"/>
  <path d="M400 210v240M310 270h180M310 390h180" stroke="${seed.accent}" stroke-width="16" stroke-linecap="round"/>
  <text x="400" y="580" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="56" font-weight="700" fill="#01264e">${escapeXml(seed.name)}</text>
  <text x="400" y="640" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="30" fill="#5b6b80">Category</text>
</svg>`;

  const banner = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="400" viewBox="0 0 1600 400">
  <rect x="0" y="0" width="18" height="400" fill="${seed.accent}"/>
  <circle cx="200" cy="200" r="90" fill="${seed.accent}" opacity="0.16"/>
  <circle cx="200" cy="200" r="90" fill="none" stroke="${seed.accent}" stroke-width="10"/>
  <path d="M200 150v100M165 175h70M165 225h70" stroke="${seed.accent}" stroke-width="12" stroke-linecap="round"/>
  <text x="360" y="270" font-family="Helvetica, Arial, sans-serif" font-size="72" font-weight="700" fill="#01264e">${escapeXml(seed.name)}</text>
</svg>`;

  if (APPLY) {
    fs.mkdirSync(CATEGORY_IMAGE_DIR, { recursive: true });
    if (!fs.existsSync(imageFile)) {
      await sharp(Buffer.from(card)).flatten({ background: "#f3f6fa" }).jpeg({ quality: 88 }).toFile(imageFile);
    }
    if (!fs.existsSync(bannerFile)) {
      await sharp(Buffer.from(banner)).flatten({ background: "#f3f6fa" }).jpeg({ quality: 88 }).toFile(bannerFile);
    }
  }

  return {
    image: `/images/categories/${seed.slug}.jpg`,
    bannerImage: `/images/categories/banner-${seed.slug}.jpg`,
  };
}

function buildProductSeeds(rows: SourceRow[]): {
  products: ProductSeed[];
  dropped: SourceRow[];
  galleryCount: number;
} {
  const primaryGroups = new Map<string, SourceRow[]>();
  const primaryOrder: string[] = [];
  const duplicateRows: SourceRow[] = [];
  const dropped: SourceRow[] = [];

  for (const row of rows) {
    if (PRIMARY_STATUSES.has(row.status)) {
      const key = normalizeKey(row.name);
      if (!primaryGroups.has(key)) {
        primaryGroups.set(key, []);
        primaryOrder.push(key);
      }
      primaryGroups.get(key)!.push(row);
    } else if (GALLERY_STATUSES.has(row.status)) {
      duplicateRows.push(row);
    } else if (DROP_STATUSES.has(row.status)) {
      dropped.push(row);
    } else {
      throw new Error(`Row ${row.line}: unsupported catalogue status "${row.status}"`);
    }
  }

  const keyByDisplayName = new Map<string, string>();
  for (const key of primaryOrder) {
    const first = primaryGroups.get(key)![0];
    keyByDisplayName.set(normalizeKey(first.name), key);
  }

  const galleryByProduct = new Map<string, SourceRow[]>();
  const unresolved: SourceRow[] = [];
  for (const row of duplicateRows) {
    const targetName = GALLERY_TARGET_OVERRIDES[row.imageRef];
    let targetKey = targetName ? keyByDisplayName.get(normalizeKey(targetName)) : undefined;
    if (!targetKey) targetKey = keyByDisplayName.get(normalizeKey(row.name));
    if (!targetKey) {
      const stripped = cleanName(row.name).replace(/\s*\([^)]*\)\s*$/, "");
      targetKey = keyByDisplayName.get(normalizeKey(stripped));
    }
    if (!targetKey) {
      unresolved.push(row);
      continue;
    }
    const list = galleryByProduct.get(targetKey) ?? [];
    list.push(row);
    galleryByProduct.set(targetKey, list);
  }
  if (unresolved.length > 0) {
    throw new Error(
      `Could not match duplicate/gallery rows to products: ${unresolved
        .map((row) => `${row.imageRef} (${row.name})`)
        .join(", ")}`,
    );
  }

  const products: ProductSeed[] = [];
  const usedSlugs = new Map<string, number>();

  primaryOrder.forEach((key, index) => {
    const primaryRows = primaryGroups.get(key)!;
    const firstName = cleanName(primaryRows[0].name);
    const categorySlug = mapCategorySlug({
      name: firstName,
      categorySlug: primaryRows[0].categorySlug,
    });

    const descriptions = primaryRows
      .map((row) => cleanDescription(row.description))
      .filter((description) => description.length > 0);
    if (descriptions.length === 0) {
      throw new Error(`No customer-facing description left for "${firstName}"`);
    }
    const description = descriptions.sort((a, b) => b.length - a.length)[0];

    const specs: Array<{ label: string; value: string }> = [];
    const seenSpecs = new Set<string>();
    for (const row of primaryRows) {
      for (const spec of cleanSpecs(row.specifications)) {
        const specKey = `${spec.label.toLowerCase()}\u0000${spec.value.toLowerCase()}`;
        if (seenSpecs.has(specKey)) continue;
        seenSpecs.add(specKey);
        specs.push(spec);
      }
    }
    const brand = specs.find((spec) => spec.label.toLowerCase() === "brand")?.value ?? "";

    const images: ProductImageSource[] = [];
    for (const row of primaryRows) {
      images.push({
        row,
        file: resolveImageFile(row.imageRef),
        alt: images.length === 0 ? firstName : `${firstName} (alternate view ${images.length + 1})`,
        role: "primary",
      });
    }
    for (const row of galleryByProduct.get(key) ?? []) {
      const altName = cleanName(row.name);
      images.push({
        row,
        file: resolveImageFile(row.imageRef),
        alt: altName && normalizeKey(altName) !== normalizeKey(firstName) ? altName : `${firstName} (view ${images.length + 1})`,
        role: "gallery",
      });
    }
    if (images.length === 0) throw new Error(`No image resolved for "${firstName}"`);

    const baseSlug = slugify(firstName);
    if (!baseSlug) throw new Error(`Could not build slug for "${firstName}"`);
    const priorCount = usedSlugs.get(baseSlug) ?? 0;
    usedSlugs.set(baseSlug, priorCount + 1);
    const slug = priorCount === 0 ? baseSlug : `${baseSlug}-${priorCount + 1}`;

    products.push({
      sku: `SHS-${String(index + 1).padStart(4, "0")}`,
      name: firstName,
      slug,
      categorySlug,
      description,
      shortDescription: makeShortDescription(description),
      specs,
      brand,
      images,
      primaryRows,
    });
  });

  return { products, dropped, galleryCount: duplicateRows.length };
}

async function listCloudinaryResources(prefix: string): Promise<
  Map<string, { public_id: string; secure_url: string; version?: number }>
> {
  const resources = new Map<string, { public_id: string; secure_url: string; version?: number }>();
  let nextCursor: string | undefined;
  do {
    const response = await cloudinary.api.resources({
      type: "upload",
      prefix,
      max_results: 500,
      ...(nextCursor ? { next_cursor: nextCursor } : {}),
    });
    for (const resource of response.resources ?? []) {
      resources.set(resource.public_id as string, {
        public_id: resource.public_id as string,
        secure_url: resource.secure_url as string,
        version: resource.version as number | undefined,
      });
    }
    nextCursor = response.next_cursor as string | undefined;
  } while (nextCursor);
  return resources;
}

async function uploadImageFile(file: string): Promise<UploadedImage> {
  const base = path.parse(file).name;
  const sourcePath = path.join(IMAGE_DIR, file);
  const buffer = fs.readFileSync(sourcePath);
  const dataUri = `data:image/webp;base64,${buffer.toString("base64")}`;

  const result = await cloudinary.uploader.upload(dataUri, {
    folder: CLOUDINARY_FOLDER,
    public_id: base,
    resource_type: "image",
    format: "webp",
    quality: "auto:good",
    transformation: [{ width: 1800, height: 1800, crop: "limit" }],
    overwrite: true,
    invalidate: true,
  });

  const thumbUrl = cloudinary.url(result.public_id, {
    secure: true,
    width: 480,
    height: 480,
    crop: "fill",
    format: "webp",
    quality: "auto:good",
    ...(result.version ? { version: result.version } : {}),
  });

  return {
    url: result.secure_url,
    thumbUrl,
    publicId: result.public_id,
  };
}

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is missing from .env.local");
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const cloudKey = process.env.CLOUDINARY_API_KEY;
  const cloudSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !cloudKey || !cloudSecret) {
    throw new Error("Cloudinary credentials are missing from .env.local.");
  }
  cloudinary.config({
    cloud_name: cloudName,
    api_key: cloudKey,
    api_secret: cloudSecret,
    secure: true,
    analytics: false,
  });

  console.log(`Mode: ${APPLY ? "APPLY" : "DRY RUN"}`);
  console.log(`Reading ${CSV_PATH}...`);
  if (!fs.existsSync(CSV_PATH)) throw new Error(`CSV file not found: ${CSV_PATH}`);
  const rawRows = parseCsv(fs.readFileSync(CSV_PATH, "utf8"));
  const rows: SourceRow[] = rawRows.map((raw, index) => ({
    line: index + 2,
    imageRef: clean(raw.image_ref),
    name: clean(raw.name),
    categorySlug: clean(raw.slug),
    description: clean(raw.description),
    specifications: clean(raw.specifications),
    status: clean(raw.status),
  }));

  const { products, dropped, galleryCount } = buildProductSeeds(rows);
  const neededFiles = [...new Set(products.flatMap((product) => product.images.map((image) => image.file)))];
  const totalAttachedImages = products.reduce((sum, product) => sum + product.images.length, 0);

  console.log(`  CSV rows: ${rows.length}`);
  console.log(`  Unique products: ${products.length}`);
  console.log(`  Gallery/duplicate rows attached: ${galleryCount}`);
  console.log(`  Duplicate-drop rows skipped: ${dropped.length}`);
  console.log(`  Image attachments: ${totalAttachedImages} across ${neededFiles.length} unique files`);

  if (products.length !== EXPECTED_PRODUCTS) {
    throw new Error(`Expected ${EXPECTED_PRODUCTS} products, built ${products.length}`);
  }
  if (neededFiles.length !== EXPECTED_IMAGES || totalAttachedImages !== EXPECTED_IMAGES) {
    throw new Error(
      `Expected ${EXPECTED_IMAGES} images, got ${neededFiles.length} unique files / ${totalAttachedImages} attachments`,
    );
  }
  if (dropped.length !== EXPECTED_DUPLICATE_DROP) {
    throw new Error(`Expected ${EXPECTED_DUPLICATE_DROP} duplicate_drop row, got ${dropped.length}`);
  }
  const slugSet = new Set(products.map((product) => product.slug));
  if (slugSet.size !== products.length) throw new Error("Generated duplicate product slugs.");

  const categoryCounts = new Map<string, number>();
  for (const product of products) {
    categoryCounts.set(product.categorySlug, (categoryCounts.get(product.categorySlug) ?? 0) + 1);
  }
  console.log("\nPlanned category distribution:");
  for (const [slug, count] of [...categoryCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))) {
    console.log(`  ${slug}: ${count}`);
  }

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 12000 });
  console.log("\nConnected to MongoDB.");

  // --- Categories -----------------------------------------------------------
  const categories = await Category.find({}).select("name slug parent order image bannerImage").lean();
  const categoryBySlug = new Map(categories.map((category) => [category.slug, category]));
  const electronics = categoryBySlug.get("electronics");
  if (!electronics) throw new Error('Super category "electronics" not found.');
  const solarSystem = categoryBySlug.get("solar-system");
  if (!solarSystem) throw new Error('Super category "solar-system" not found.');

  const categoriesCreated: string[] = [];
  if (!categoryBySlug.has(NEW_CATEGORY.slug)) {
    const images = await generateCategoryImages(NEW_CATEGORY);
    if (APPLY) {
      const created = await Category.create({
        name: NEW_CATEGORY.name,
        slug: NEW_CATEGORY.slug,
        slugHistory: [],
        description: NEW_CATEGORY.description,
        image: images.image,
        bannerImage: images.bannerImage,
        showOnHome: NEW_CATEGORY.showOnHome,
        order: NEW_CATEGORY.order,
        active: true,
        seoTitle: "",
        seoDescription: "",
        noindex: false,
        googleProductCategory: "",
        parent: electronics._id,
      });
      categoryBySlug.set(NEW_CATEGORY.slug, created);
      console.log(`  + Created category ${NEW_CATEGORY.name} (${NEW_CATEGORY.slug}) under Electronics.`);
    } else {
      console.log(`  + Would create category ${NEW_CATEGORY.name} (${NEW_CATEGORY.slug}) under Electronics.`);
      categoryBySlug.set(NEW_CATEGORY.slug, {
        _id: new mongoose.Types.ObjectId(),
        name: NEW_CATEGORY.name,
        slug: NEW_CATEGORY.slug,
        parent: electronics._id,
      } as (typeof categories)[number]);
    }
    categoriesCreated.push(NEW_CATEGORY.slug);
  } else {
    console.log(`  Category ${NEW_CATEGORY.name} already exists.`);
  }

  const missingCategories = [...categoryCounts.keys()].filter((slug) => !categoryBySlug.has(slug));
  if (missingCategories.length > 0) {
    throw new Error(`Category slugs missing from the database: ${missingCategories.join(", ")}`);
  }
  for (const product of products) {
    const category = categoryBySlug.get(product.categorySlug);
    if (!category) throw new Error(`Category ${product.categorySlug} missing for ${product.name}`);
    const parentSlug =
      category.parent === null || category.parent === undefined
        ? null
        : String(category.parent) === String(electronics._id)
          ? "electronics"
          : String(category.parent) === String(solarSystem._id)
            ? "solar-system"
            : "other";
    if (category.slug !== "solar-system" && category.slug !== "electronics" && !parentSlug) {
      throw new Error(`Category ${category.slug} has no parent assigned.`);
    }
  }

  // --- Images ---------------------------------------------------------------
  let uploads: Map<string, UploadedImage>;
  let reusedCount = 0;
  let uploadedCount = 0;
  const uploadErrors: string[] = [];

  if (APPLY) {
    console.log(`\nUploading ${neededFiles.length} product images to Cloudinary (${CLOUDINARY_FOLDER})...`);
    const existing = await listCloudinaryResources(`${CLOUDINARY_FOLDER}/`);
    uploads = new Map<string, UploadedImage>();
    for (const file of neededFiles) {
      const base = path.parse(file).name;
      const publicId = `${CLOUDINARY_FOLDER}/${base}`;
      const existingResource = existing.get(publicId);
      if (existingResource) {
        uploads.set(file, {
          url: existingResource.secure_url,
          thumbUrl: cloudinary.url(existingResource.public_id, {
            secure: true,
            width: 480,
            height: 480,
            crop: "fill",
            format: "webp",
            quality: "auto:good",
            ...(existingResource.version ? { version: existingResource.version } : {}),
          }),
          publicId: existingResource.public_id,
        });
        reusedCount += 1;
        continue;
      }

      let uploaded: UploadedImage | null = null;
      let lastError: unknown;
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        try {
          uploaded = await uploadImageFile(file);
          break;
        } catch (error) {
          lastError = error;
          if (attempt < 3) {
            await new Promise((resolve) => setTimeout(resolve, 1500 * attempt));
          }
        }
      }
      if (!uploaded) {
        const message = lastError instanceof Error ? lastError.message : String(lastError);
        uploadErrors.push(`${file}: ${message}`);
        console.error(`  FAILED ${file}: ${message}`);
        continue;
      }
      uploads.set(file, uploaded);
      uploadedCount += 1;
      if (uploadedCount % 25 === 0) console.log(`  uploaded ${uploadedCount}/${neededFiles.length}...`);
    }
    console.log(`  Uploaded ${uploadedCount}, reused ${reusedCount}, failed ${uploadErrors.length}.`);
    if (uploadErrors.length > 0) {
      throw new Error(`Image upload failed for ${uploadErrors.length} file(s); products were not written.`);
    }
  } else {
    uploads = new Map<string, UploadedImage>();
    for (const file of neededFiles) {
      const base = path.parse(file).name;
      uploads.set(file, {
        url: `(dry-run) https://res.cloudinary.com/${cloudName}/image/upload/v1/${CLOUDINARY_FOLDER}/${base}.webp`,
        thumbUrl: `(dry-run) https://res.cloudinary.com/${cloudName}/image/upload/c_fill,h_480,q_auto:good,w_480/v1/${CLOUDINARY_FOLDER}/${base}.webp`,
        publicId: `${CLOUDINARY_FOLDER}/${base}`,
      });
    }
    console.log(`\nDry run: would upload ${neededFiles.length} images to Cloudinary (${CLOUDINARY_FOLDER}).`);
  }

  // --- Products -------------------------------------------------------------
  const existingProducts = await Product.find({})
    .select("_id slug mpn publishStatus tags price stock")
    .lean();
  const existingBySlug = new Map(existingProducts.map((product) => [product.slug, product]));
  const existingByMpn = new Map(
    existingProducts.filter((product) => product.mpn).map((product) => [product.mpn, product]),
  );

  const report = {
    mode: APPLY ? "apply" : "dry-run",
    summary: {
      csvRows: rows.length,
      products: products.length,
      created: 0,
      updated: 0,
      skipped: 0,
      errors: 0,
      images: neededFiles.length,
      imageAttachments: totalAttachedImages,
      uploaded: uploadedCount,
      reused: reusedCount,
      galleryRows: galleryCount,
      droppedRows: dropped.length,
      categoriesCreated,
    },
    categoryCounts: Object.fromEntries([...categoryCounts.entries()].sort((a, b) => a[0].localeCompare(b[0]))),
    products: products.map((product) => ({
      sku: product.sku,
      name: product.name,
      slug: product.slug,
      category: product.categorySlug,
      price: null,
      stock: 0,
      status: "out_of_stock",
      description: product.description,
      shortDescription: product.shortDescription,
      specs: product.specs,
      brand: product.brand,
      images: product.images.map((image) => ({
        file: image.file,
        role: image.role,
        alt: image.alt,
        url: uploads.get(image.file)?.url,
      })),
    })),
    created: [] as Array<{ sku: string; name: string; slug: string; category: string; images: number }>,
    updated: [] as Array<{ sku: string; name: string; slug: string; category: string; images: number }>,
    errors: [] as string[],
  };

  let createdCount = 0;
  let updatedCount = 0;

  for (const product of products) {
    const category = categoryBySlug.get(product.categorySlug)!;
    const images = product.images.map((image) => {
      const uploaded = uploads.get(image.file);
      if (!uploaded) throw new Error(`No uploaded image for ${image.file}`);
      return { src: uploaded.url, thumbSrc: uploaded.thumbUrl, alt: image.alt };
    });
    const gallery = images.map((image) => image.src);
    const primary = images[0];
    const specs = [...product.specs, { label: "Category", value: category.name }];

    const existing =
      existingBySlug.get(product.slug) ??
      existingByMpn.get(product.sku) ??
      null;

    const doc = {
      name: product.name,
      pageTitle: product.name,
      slug: product.slug,
      publishStatus: "active" as const,
      tags: [SOURCE_TAG, product.categorySlug],
      seoTitle: "",
      seoDescription: "",
      noindex: false,
      brand: product.brand,
      gtin: "",
      mpn: product.sku,
      lowStockThreshold: 5,
      archivedAt: null,
      description: product.description,
      shortDescription: product.shortDescription,
      image: primary.src,
      gallery,
      category: category._id,
      badge: null,
      rating: 0,
      reviewCount: 0,
      ratingAverage: 0,
      ratingCount: 0,
      compareAtPrice: null,
      images,
      options: { colors: [], sizes: [] },
      variants: [],
      detailsIntro: product.description,
      features: [],
      detailBanner: null,
      shippingReturns: "Contact us for shipping and return information.",
      sizeGuide: null,
      relatedProductIds: [],
      cardTitle: null,
      cardSubtitle: null,
      specs,
      highlights: [],
      featuredOrder: null,
      bestSellerOrder: null,
      campaignIds: [],
      popularityScore: 0,
    };

    if (existing) {
      if (APPLY) {
        try {
          const result = await Product.updateOne({ _id: existing._id }, { $set: doc }, { runValidators: true });
          if (result.matchedCount !== 1) {
            throw new Error(`Update matched ${result.matchedCount} product(s).`);
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          report.errors.push(`${product.sku} ${product.name}: ${message}`);
          console.error(`  ERROR ${product.sku} ${product.name}: ${message}`);
          continue;
        }
      }
      updatedCount += 1;
      report.updated.push({
        sku: product.sku,
        name: product.name,
        slug: product.slug,
        category: product.categorySlug,
        images: images.length,
      });
      if (APPLY || updatedCount <= 5) {
        console.log(`  UPDATE ${product.sku} ${product.name} [${product.categorySlug}] (${images.length} image${images.length === 1 ? "" : "s"})`);
      }
      continue;
    }

    if (APPLY) {
      try {
        await Product.create({
          ...doc,
          slugHistory: [],
          price: null,
          priceMax: null,
          stock: 0,
          status: "out_of_stock" as const,
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        report.errors.push(`${product.sku} ${product.name}: ${message}`);
        console.error(`  ERROR ${product.sku} ${product.name}: ${message}`);
        continue;
      }
    }
    createdCount += 1;
    report.created.push({
      sku: product.sku,
      name: product.name,
      slug: product.slug,
      category: product.categorySlug,
      images: images.length,
    });
    if (APPLY || createdCount <= 5) {
      console.log(`  CREATE ${product.sku} ${product.name} [${product.categorySlug}] (${images.length} image${images.length === 1 ? "" : "s"})`);
    }
  }

  report.summary.created = createdCount;
  report.summary.updated = updatedCount;
  report.summary.errors = report.errors.length;

  console.log("\nImport summary:");
  console.log(`  ${DRY_RUN ? "Would create" : "Created"}: ${createdCount}`);
  console.log(`  ${DRY_RUN ? "Would update" : "Updated"}: ${updatedCount}`);
  console.log(`  Images: ${DRY_RUN ? `would upload ${neededFiles.length}` : `uploaded ${uploadedCount}, reused ${reusedCount}`}`);
  console.log(`  Errors: ${report.errors.length}`);
  if (categoriesCreated.length > 0) console.log(`  Categories created: ${categoriesCreated.join(", ")}`);

  if (APPLY && report.errors.length === 0) {
    const catalogueFilter = { tags: SOURCE_TAG };
    const [
      totalCatalogue,
      activeCatalogue,
      nullPrice,
      priced,
      zeroStock,
      outOfStock,
      withImages,
      withCloudinaryImage,
      aggregateCounts,
      imageCountAggregate,
      placeholderCount,
    ] = await Promise.all([
      Product.countDocuments(catalogueFilter),
      Product.countDocuments({ ...catalogueFilter, publishStatus: "active" }),
      Product.countDocuments({ ...catalogueFilter, price: null }),
      Product.countDocuments({ ...catalogueFilter, price: { $ne: null } }),
      Product.countDocuments({ ...catalogueFilter, stock: 0 }),
      Product.countDocuments({ ...catalogueFilter, status: "out_of_stock" }),
      Product.countDocuments({ ...catalogueFilter, "images.0": { $exists: true } }),
      Product.countDocuments({ ...catalogueFilter, "images.0.src": /^https:\/\/res\.cloudinary\.com\// }),
      Product.aggregate([
        { $match: { tags: SOURCE_TAG } },
        { $group: { _id: "$category", count: { $sum: 1 } } },
      ]),
      Product.aggregate([
        { $match: { tags: SOURCE_TAG } },
        { $group: { _id: null, images: { $sum: { $size: "$images" } }, products: { $sum: 1 } } },
      ]),
      Product.countDocuments({
        ...catalogueFilter,
        $or: [{ image: /placeholder/i }, { "images.src": /placeholder/i }],
      }),
    ]);

    console.log("\nDatabase verification:");
    console.log(`  Catalogue products: ${totalCatalogue}`);
    console.log(`  Active: ${activeCatalogue} | price null: ${nullPrice} | priced: ${priced}`);
    console.log(`  Stock 0: ${zeroStock} | out_of_stock: ${outOfStock}`);
    console.log(`  Products with images: ${withImages} | first image on Cloudinary: ${withCloudinaryImage}`);
    console.log(`  Placeholder image references: ${placeholderCount}`);
    const imageAggregate = imageCountAggregate[0] as { images?: number; products?: number } | undefined;
    console.log(`  Stored image attachments: ${imageAggregate?.images ?? 0} across ${imageAggregate?.products ?? 0} products`);

    const idToSlug = new Map(categories.map((category) => [String(category._id), category.slug]));
    idToSlug.set(String(categoryBySlug.get(NEW_CATEGORY.slug)?._id ?? ""), NEW_CATEGORY.slug);
    const dbCounts = new Map(
      (aggregateCounts as Array<{ _id: string; count: number }>).map((entry) => [
        idToSlug.get(String(entry._id)) ?? String(entry._id),
        entry.count,
      ]),
    );
    console.log("  Per-category product counts:");
    for (const slug of [...categoryCounts.keys()].sort()) {
      console.log(`    ${slug}: ${dbCounts.get(slug) ?? 0}`);
    }

    const checks: Array<[string, boolean]> = [
      [`catalogue products = ${EXPECTED_PRODUCTS}`, totalCatalogue === EXPECTED_PRODUCTS],
      [`active = ${EXPECTED_PRODUCTS}`, activeCatalogue === EXPECTED_PRODUCTS],
      ["all products have Cloudinary images", withImages === EXPECTED_PRODUCTS && withCloudinaryImage === EXPECTED_PRODUCTS],
      ["no placeholder images", placeholderCount === 0],
      [`stored image attachments = ${EXPECTED_IMAGES}`, (imageAggregate?.images ?? 0) === EXPECTED_IMAGES],
      [
        "per-category counts match",
        [...categoryCounts.entries()].every(([slug, count]) => dbCounts.get(slug) === count),
      ],
    ];
    // Pricing and stock are only enforced for a fresh seed; later runs update
    // catalogue content without overwriting manual shop pricing/stock.
    if (createdCount === EXPECTED_PRODUCTS && updatedCount === 0) {
      checks.push(["all prices null", nullPrice === EXPECTED_PRODUCTS && priced === 0]);
      checks.push(["all stock 0 and out_of_stock", zeroStock === EXPECTED_PRODUCTS && outOfStock === EXPECTED_PRODUCTS]);
    }
    const failed = checks.filter(([, ok]) => !ok);
    if (failed.length > 0) {
      throw new Error(`Database verification failed: ${failed.map(([label]) => label).join("; ")}`);
    }
    console.log("  All verification checks passed.");
  }

  fs.mkdirSync(path.dirname(REPORT_PATH), { recursive: true });
  fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2));
  console.log(`\nReport: ${REPORT_PATH}`);

  await mongoose.disconnect();
  console.log("Done.");
}

main().catch(async (error) => {
  console.error("Catalogue import failed:", error instanceof Error ? error.message : error);
  await mongoose.disconnect().catch(() => undefined);
  process.exit(1);
});
