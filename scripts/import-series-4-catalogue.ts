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
 * Imports Series 4 of the audited product catalogue
 * ("dataset/series_4_product_catalog-v28.csv" + "dataset/images/").
 *
 * - Only rows whose status_qc is "Approved" are imported. Every other QC
 *   status (Excluded (Review), Excluded (Duplicate), Excluded (3D Printer))
 *   is reported and skipped.
 * - Product slugs are generated from product_name because the CSV `slug`
 *   column is the category slug, not the product slug.
 * - Products reuse the existing leaf categories by slug and create any
 *   missing leaf under its super category. Batteries and Lighting stay under
 *   Solar System; every other Series 4 category stays under Electronics.
 * - Images are uploaded to Cloudinary under solarhome/products, reusing an
 *   existing asset with the same public id when present.
 * - Every newly created product is seeded with price=null ("Price on request"),
 *   stock=0 ("Out of stock"), and status="out_of_stock". Re-running --force
 *   refreshes catalogue content/images but preserves manual price and stock.
 *
 * Run with: npx tsx scripts/import-series-4-catalogue.ts [--force]
 * (dry-run by default; pass --force to upload images and write to MongoDB)
 */

const CSV_PATH = path.join("dataset", "series_4_product_catalog-v28.csv");
const IMAGE_DIR = path.join("dataset", "images");
const CATEGORY_IMAGE_DIR = path.join("public", "images", "categories");
const CLOUDINARY_FOLDER = "solarhome/products";
const SOURCE_TAG = "catalogue";
const APPLY = process.argv.includes("--force");
const DRY_RUN = !APPLY;
const REPORT_PATH = DRY_RUN
  ? "/tmp/opencode/series-4-catalogue-import-report-dry-run.json"
  : "/tmp/opencode/series-4-catalogue-import-report.json";

const EXPECTED_APPROVED = 202;
const EXPECTED_EXCLUDED = 74;
const EXPECTED_IMAGES = 202;

const APPROVED_STATUS = "Approved";
const SUPER_SLUGS = new Set(["solar-system", "electronics"]);

/** Parent route requirements that override a CSV super_category value. */
const PARENT_OVERRIDES = new Map<string, string>([
  ["motors-pumps", "electronics"],
  ["power-supplies", "electronics"],
  ["batteries", "solar-system"],
  ["lighting", "solar-system"],
]);

const CATEGORY_ACCENTS: Record<string, string> = {
  "solar-system": "#d97706",
  electronics: "#1d4ed8",
};

type CsvRow = Record<string, string>;

type SourceRow = {
  line: number;
  sku: string;
  name: string;
  superCategorySlug: string;
  categoryName: string;
  categorySlug: string;
  categoryUrl: string;
  status: string;
  qcReason: string;
  description: string;
  specs: Array<{ label: string; value: string }>;
  brand: string;
  imageRef: string;
};

type ProductSeed = {
  sku: string;
  name: string;
  baseSlug: string;
  slug: string;
  superCategorySlug: string;
  categorySlug: string;
  categoryName: string;
  description: string;
  shortDescription: string;
  specs: Array<{ label: string; value: string }>;
  brand: string;
  imageFile: string;
};

type UploadedImage = {
  url: string;
  thumbUrl: string;
  publicId: string;
};

const clean = (value: unknown): string => String(value ?? "").replace(/\s+/g, " ").trim();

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
  let text = sentence
    .replace(
      /;\s*[^.]*\b(?:cropped in photo|verify|confirm|unverified|deduplicate|auditability|for QC)\b[^.]*\.?/gi,
      ".",
    )
    .replace(/\s+with cropped spec sticker\b/gi, "")
    .replace(/\s*\((?:verify|unverified|confirm|check)[^)]*\)/gi, "");
  // Drop trailing advisory clauses such as ", so verify ... before stocking".
  text = text.replace(/,\s*(?:so\s+)?(?:verify|confirm|check|measure|deduplicate)\b[^.]*\.?/gi, ".");
  // Drop internal QC qualifiers such as ", requiring verification before stock".
  text = text.replace(/,\s*requiring\b[^.]*\b(?:verify|verification|confirm|check)\b[^.]*/gi, "");
  return clean(text);
};

const cleanDescription = (raw: string): string => {
  let text = clean(raw);
  text = text.replace(/\s+in the sample photo\b/gi, "");
  // Protect dotted abbreviations so sentence splitting does not break them.
  text = text.replace(/\b(vs|e\.g|i\.e)\.\s+/gi, (_match, abbr: string) => `${abbr}\uE000 `);
  const sentences = text.split(/(?<=[.!?])\s+/);
  const kept: string[] = [];

  for (const original of sentences) {
    let sentence = original.trim();
    if (!sentence) continue;

    // Remove internal catalogue/SKU cross-references while keeping any
    // customer-facing clause in the same sentence.
    if (/^Distinct\b/i.test(sentence) && sentence.includes(";")) {
      sentence = clean(
        sentence
          .split(/\s*;\s*/)
          .filter(
            (part) =>
              !/^Distinct\b/i.test(part.trim()) && !/\bS[234]-\d+\b/i.test(part),
          )
          .join("; "),
      );
      if (sentence) sentence = sentence.charAt(0).toUpperCase() + sentence.slice(1);
    }
    sentence = sentence
      .replace(/\s*\(already in catalog[^)]*\)/gi, "")
      .replace(/\s*\([^)]*\bS[234]-\d+\b[^)]*\)/gi, "");

    if (
      /^(Verify|Confirm|Record|Deduplicate|Align|Treat|Measure|Check|Inspect|Validate|Consolidate|Quarantine)\b/i.test(
        sentence,
      )
    ) {
      continue;
    }
    if (
      /\b(during QA|before listing|before publishing|before stocking|before shipping|before customer dispatch|prior to export|for QC|QC note|warrants authenticity|compliance checks|cannot be safely assigned|cannot be confirmed|appearance alone|incubator-element rules|avoid redundant listings|redundant listings|already in catalog|Sub-Batch\s+\d|truncated in|deduplicat\w*|consolidate duplicate|storefront export|storefront import|retained in v4|for auditability|QC auditability|flagged in notes)\b/i.test(
        sentence,
      )
    ) {
      continue;
    }
    if (/\bS[234]-\d+\b/i.test(sentence)) continue;
    if (/^(?:Image is|Photo is|Row truncated)\b/i.test(sentence)) continue;
    sentence = stripInternalClauses(sentence);
    if (/\b(?:verify|unverified)\b/i.test(sentence)) continue;
    if (/\bstatus checks?\b/i.test(sentence)) continue;
    if (/^Non-medical disclaimer\.?$/i.test(sentence)) continue;

    sentence = sentence.replace(/\uE000/g, ".");
    if (!sentence) continue;
    kept.push(sentence);
  }

  return clean(kept.join(" "));
};

const cleanSpecValue = (raw: string): string => {
  const text = clean(raw)
    .replace(/[,;]\s*(?:verify|confirm|check|unverified|unconfirmed)\b[^)]*/gi, "")
    .replace(/\s*[/\-]\s*(?:verify|confirm|check|unverified|unconfirmed)\b.*$/gi, "")
    .replace(/\s*\([^)]*\b(?:verify|confirm|check|unverified|unconfirmed)\b[^)]*\)/gi, "")
    .replace(/\s*\((?:verify|unverified|confirm|check|unconfirmed)[^)]*\)/gi, "")
    .replace(/\s*\b(?:verify|unverified|unconfirmed)\b\s*$/gi, "");
  const value = clean(text).replace(/\(\s*\)/g, "").trim();
  if (!value) return "";
  if (/^(?:verify|unverified|unconfirmed|confirm|check|deduplicate)\b/i.test(value)) return "";
  return value;
};

const cleanCompatibilityNotes = (raw: string): string => {
  const clauses = clean(raw)
    .split(/\s*;\s*/)
    .flatMap((clause) => clause.split(/(?<=[.!?])\s+/))
    .map((clause) =>
      clean(
        clause
          .replace(/\s*\([^)]*\bS[234]-\d+\b[^)]*\)/gi, "")
          .replace(/\s*\(already in catalog[^)]*\)/gi, "")
          .replace(/,\s*(?:so\s+)?(?:verify|confirm|deduplicate)\b[^,;.]*\.?/gi, ".")
          .replace(/\s*\((?:verify|confirm)[^)]*\)/gi, ""),
      ),
    )
    .filter(Boolean)
    .filter(
      (clause) =>
        !/\b(deduplicat|storefront|overlap with S2|single-unit SKU|crop(?:ped)?|QC note|sample photo|category tag|bundle vs monitor SKU|clean catal?og art|before stocking|before listing|before publishing|before customer dispatch|before export|prior to export|standalone SKU|Quarantine|incubator-element rules|already in catalog)\b/i.test(
          clause,
        ),
    )
    .filter(
      (clause) =>
        !/^(?:verify|confirm|check|test|measure|inspect|validate|ensure|compare)\b/i.test(clause) &&
        !/\b(?:verify|confirm|check)\b/i.test(clause) &&
        !/\bS[234]-\d+\b/i.test(clause),
    );

  const kept: string[] = [];
  for (const clause of clauses) {
    const normalized = clause.replace(/^(?:whether|if)\s+/i, "").trim();
    if (!normalized) continue;
    const sentence = normalized.charAt(0).toUpperCase() + normalized.slice(1);
    const withStop = /[.!?]$/.test(sentence) ? sentence : `${sentence}.`;
    if (!kept.some((existing) => existing.toLowerCase() === withStop.toLowerCase())) {
      kept.push(withStop);
    }
  }
  return kept.join(" ");
};

const parseSpecs = (raw: SourceRow["specs"], extra: SourceRow["specs"]): Array<{ label: string; value: string }> => {
  const specs: Array<{ label: string; value: string }> = [];
  const seen = new Set<string>();

  for (const spec of [...raw, ...extra]) {
    const label = clean(spec.label);
    const value = cleanSpecValue(spec.value);
    if (!label || !value) continue;
    if (/^(?:category|status|action|specs)$/i.test(label)) continue;
    if (/\bQC\b/i.test(label) || /^label note$/i.test(label)) continue;

    const key = `${label.toLowerCase()}\u0000${value.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    specs.push({ label, value });
  }

  return specs;
};

const makeShortDescription = (description: string): string => {
  if (description.length <= 220) return description;
  const cut = description.slice(0, 217);
  const lastSpace = cut.lastIndexOf(" ");
  return `${cut.slice(0, lastSpace > 140 ? lastSpace : 217).replace(/[.,;:]$/, "")}…`;
};

const parseSourceRow = (raw: CsvRow, index: number): SourceRow => {
  const sku = clean(raw.sku);
  const name = clean(raw.product_name);
  const categoryName = clean(raw.category);
  const categorySlug = clean(raw.slug);
  const categoryUrl = clean(raw.category_url);
  const rawSuper = clean(raw.super_category).toLowerCase();
  const superCategorySlug = PARENT_OVERRIDES.get(categorySlug) ?? rawSuper;
  const status = clean(raw.status_qc);
  const qcReason = clean(raw.qc_reason);
  const description = cleanDescription(raw.description);
  const imageRef = clean(raw.image_filename);

  if (!sku) throw new Error(`Row ${index + 2}: missing sku`);
  if (!name) throw new Error(`Row ${index + 2} (${sku}): missing product_name`);
  if (!categorySlug) throw new Error(`Row ${index + 2} (${sku}): missing category slug`);
  if (categoryUrl && categoryUrl !== `/category/${categorySlug}`) {
    throw new Error(
      `Row ${index + 2} (${sku}): category_url "${categoryUrl}" does not match slug "${categorySlug}"`,
    );
  }
  if (!SUPER_SLUGS.has(superCategorySlug)) {
    throw new Error(
      `Row ${index + 2} (${sku}): unsupported super_category "${rawSuper}"`,
    );
  }
  if (!imageRef) throw new Error(`Row ${index + 2} (${sku}): missing image_filename`);

  const imagePath = path.join(IMAGE_DIR, imageRef);
  if (!fs.existsSync(imagePath)) {
    throw new Error(`Row ${index + 2} (${sku}): image not found in ${IMAGE_DIR}: ${imageRef}`);
  }
  if (path.basename(imageRef) !== imageRef) {
    throw new Error(`Row ${index + 2} (${sku}): image filename must not contain a path: ${imageRef}`);
  }
  if (!description) {
    throw new Error(`Row ${index + 2} (${sku}): no customer-facing description left`);
  }

  const specPairs: Array<{ label: string; value: string }> = [];
  for (let n = 1; n <= 4; n += 1) {
    const entry = clean(raw[`spec_${n}`]);
    if (!entry) continue;
    const colon = entry.indexOf(":");
    if (colon <= 0) continue;
    specPairs.push({
      label: entry.slice(0, colon).trim(),
      value: entry.slice(colon + 1).trim(),
    });
  }

  const extraPairs: Array<{ label: string; value: string }> = [
    { label: "Voltage Rating", value: clean(raw.voltage_rating) },
    { label: "Current / Power Rating", value: clean(raw.current_power_rating) },
    { label: "Package / Form Factor", value: clean(raw.package_or_form_factor) },
    { label: "Compatibility Notes", value: cleanCompatibilityNotes(raw.compatibility_notes) },
  ];

  const specs = parseSpecs(specPairs, extraPairs);
  const brandSpec = specs.find((spec) => /^brand(?:\b|\/)/i.test(spec.label));

  return {
    line: index + 2,
    sku,
    name,
    superCategorySlug,
    categoryName,
    categorySlug,
    categoryUrl,
    status,
    qcReason,
    description,
    specs,
    brand: brandSpec?.value ?? "",
    imageRef,
  };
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
  const parsedRows = rawRows.map((raw, index) => parseSourceRow(raw, index));
  const approvedRows = parsedRows.filter((row) => row.status === APPROVED_STATUS);
  const excludedRows = parsedRows.filter((row) => row.status !== APPROVED_STATUS);

  const statusCounts = new Map<string, number>();
  for (const row of parsedRows) {
    statusCounts.set(row.status || "(missing)", (statusCounts.get(row.status || "(missing)") ?? 0) + 1);
  }

  console.log(`  CSV rows: ${parsedRows.length}`);
  console.log(`  Approved: ${approvedRows.length}`);
  console.log(`  Excluded/skipped: ${excludedRows.length}`);
  for (const [status, count] of [...statusCounts.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    console.log(`    ${status}: ${count}`);
  }

  const approvedSkus = new Set(approvedRows.map((row) => row.sku));
  if (approvedSkus.size !== approvedRows.length) {
    const dupes = approvedRows
      .map((row) => row.sku)
      .filter((sku, index, all) => all.indexOf(sku) !== index);
    throw new Error(`Duplicate approved SKUs: ${[...new Set(dupes)].join(", ")}`);
  }
  const excludedSkus = excludedRows.map((row) => row.sku).filter(Boolean);
  const overlap = excludedSkus.filter((sku) => approvedSkus.has(sku));
  if (overlap.length > 0) {
    throw new Error(`SKUs marked both Approved and excluded: ${overlap.join(", ")}`);
  }
  if (approvedRows.length !== EXPECTED_APPROVED) {
    throw new Error(`Expected ${EXPECTED_APPROVED} Approved rows, parsed ${approvedRows.length}`);
  }
  if (excludedRows.length !== EXPECTED_EXCLUDED) {
    throw new Error(`Expected ${EXPECTED_EXCLUDED} excluded rows, parsed ${excludedRows.length}`);
  }

  const buildProductSeeds = (rows: SourceRow[]): ProductSeed[] =>
    rows.map((row) => ({
      sku: row.sku,
      name: row.name,
      baseSlug: slugify(row.name),
      slug: slugify(row.name),
      superCategorySlug: row.superCategorySlug,
      categorySlug: row.categorySlug,
      categoryName: row.categoryName,
      description: row.description,
      shortDescription: makeShortDescription(row.description),
      specs: row.specs,
      brand: row.brand,
      imageFile: row.imageRef,
    }));

  const products = buildProductSeeds(approvedRows);
  for (const product of products) {
    if (!product.baseSlug) throw new Error(`Could not build slug for "${product.name}"`);
    const internalWording =
      /\b(?:verify|unverified|confirm|unconfirmed|deduplicat\w*|QC note|before publishing|before listing|before stocking|incubator-element|already in catalog)\b|\bS[234]-\d+\b/i;
    if (internalWording.test(product.name)) {
      throw new Error(`Uncleaned QC/internal wording in name for ${product.sku}: ${product.name}`);
    }
    if (internalWording.test(product.description)) {
      throw new Error(`Uncleaned QC/internal wording in description for ${product.sku}`);
    }
    for (const spec of product.specs) {
      if (internalWording.test(`${spec.label}: ${spec.value}`)) {
        throw new Error(
          `Uncleaned QC/internal wording in spec for ${product.sku}: ${spec.label}: ${spec.value}`,
        );
      }
    }
  }

  const neededFiles = [...new Set(products.map((product) => product.imageFile))];
  console.log(`  Unique products: ${products.length}`);
  console.log(`  Image files: ${neededFiles.length}`);
  if (neededFiles.length !== EXPECTED_IMAGES) {
    throw new Error(`Expected ${EXPECTED_IMAGES} unique approved images, found ${neededFiles.length}`);
  }

  const categoryCounts = new Map<string, number>();
  const superCategoryByLeaf = new Map<string, string>();
  const categoryNameByLeaf = new Map<string, string>();
  for (const product of products) {
    categoryCounts.set(product.categorySlug, (categoryCounts.get(product.categorySlug) ?? 0) + 1);
    superCategoryByLeaf.set(product.categorySlug, product.superCategorySlug);
    categoryNameByLeaf.set(product.categorySlug, product.categoryName);
  }
  console.log("\nPlanned category distribution:");
  for (const [slug, count] of [...categoryCounts.entries()].sort((a, b) => a[0].localeCompare(b[0]) || b[1] - a[1])) {
    console.log(`  ${slug} (${superCategoryByLeaf.get(slug)}): ${count}`);
  }

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 12000 });
  console.log("\nConnected to MongoDB.");

  // --- Categories -----------------------------------------------------------
  const categories = await Category.find({}).select("name slug parent order image bannerImage").lean();
  const categoryBySlug = new Map(categories.map((category) => [category.slug, category]));
  const superCategoryBySlug = new Map<string, (typeof categories)[number]>();
  for (const superSlug of SUPER_SLUGS) {
    const superCategory = categoryBySlug.get(superSlug);
    if (!superCategory) throw new Error(`Super category "${superSlug}" not found.`);
    superCategoryBySlug.set(superSlug, superCategory);
  }

  const categoriesCreated: string[] = [];
  let nextOrder =
    Math.max(0, ...categories.filter((category) => category.parent).map((category) => category.order ?? 0)) + 10;

  const missingCategorySlugs = [...categoryCounts.keys()].filter((slug) => !categoryBySlug.has(slug));
  for (const slug of missingCategorySlugs) {
    const superSlug = superCategoryByLeaf.get(slug)!;
    const superCategory = superCategoryBySlug.get(superSlug)!;
    const name = categoryNameByLeaf.get(slug) ?? slug;
    const seed = {
      name,
      slug,
      description: `${name} and related components.`,
      showOnHome: true,
      order: nextOrder,
      parentSlug: superSlug,
      accent: CATEGORY_ACCENTS[superSlug] ?? "#1d4ed8",
    };
    nextOrder += 10;
    const images = await generateCategoryImages(seed);
    if (APPLY) {
      const created = await Category.create({
        name: seed.name,
        slug: seed.slug,
        slugHistory: [],
        description: seed.description,
        image: images.image,
        bannerImage: images.bannerImage,
        showOnHome: seed.showOnHome,
        order: seed.order,
        active: true,
        seoTitle: "",
        seoDescription: "",
        noindex: false,
        googleProductCategory: "",
        parent: superCategory._id,
      });
      categoryBySlug.set(slug, created);
      console.log(`  + Created category ${name} (${slug}) under ${superSlug}.`);
    } else {
      console.log(`  + Would create category ${name} (${slug}) under ${superSlug}.`);
      categoryBySlug.set(slug, {
        _id: new mongoose.Types.ObjectId(),
        name,
        slug,
        parent: superCategory._id,
        order: seed.order,
      } as (typeof categories)[number]);
    }
    categoriesCreated.push(slug);
  }

  for (const slug of categoryCounts.keys()) {
    const category = categoryBySlug.get(slug)!;
    const expectedSuper = superCategoryByLeaf.get(slug)!;
    const expectedParentId = String(superCategoryBySlug.get(expectedSuper)!._id);
    if (String(category.parent ?? "") !== expectedParentId) {
      throw new Error(
        `Category "${slug}" is not under "${expectedSuper}" (expected parent ${expectedParentId}, got ${String(category.parent ?? "null")}). Refusing to import with a misplaced category.`,
      );
    }
  }

  // --- Existing products and slug assignment --------------------------------
  const existingProducts = await Product.find({})
    .select("_id slug mpn publishStatus tags price stock")
    .lean();
  const existingByMpn = new Map(existingProducts.filter((product) => product.mpn).map((product) => [product.mpn, product]));
  const reservedSlugs = new Set(existingProducts.map((product) => product.slug));
  const usedNewSlugs = new Set<string>();

  for (const product of products) {
    const existing = existingByMpn.get(product.sku);
    if (existing) {
      product.slug = existing.slug;
      reservedSlugs.add(existing.slug);
      continue;
    }
    let candidate = product.baseSlug;
    let suffix = 2;
    while (reservedSlugs.has(candidate) || usedNewSlugs.has(candidate)) {
      candidate = `${product.baseSlug}-${suffix}`;
      suffix += 1;
    }
    product.slug = candidate;
    usedNewSlugs.add(candidate);
  }

  const productSlugSet = new Set(products.map((product) => product.slug));
  if (productSlugSet.size !== products.length) {
    throw new Error("Generated duplicate product slugs.");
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
  const report = {
    mode: APPLY ? "apply" : "dry-run",
    summary: {
      csvRows: parsedRows.length,
      approvedRows: approvedRows.length,
      excludedRows: excludedRows.length,
      statusCounts: Object.fromEntries([...statusCounts.entries()].sort((a, b) => a[0].localeCompare(b[0]))),
      products: products.length,
      created: 0,
      updated: 0,
      errors: 0,
      images: neededFiles.length,
      uploaded: uploadedCount,
      reused: reusedCount,
      categoriesCreated,
    },
    categoryCounts: Object.fromEntries(
      [...categoryCounts.entries()].sort((a, b) => a[0].localeCompare(b[0])),
    ),
    excluded: excludedRows
      .filter((row) => row.sku)
      .map((row) => ({
        sku: row.sku,
        name: row.name,
        status: row.status,
        reason: row.qcReason,
      })),
    products: products.map((product) => ({
      sku: product.sku,
      name: product.name,
      slug: product.slug,
      category: product.categorySlug,
      superCategory: product.superCategorySlug,
      price: null,
      stock: 0,
      status: "out_of_stock",
      description: product.description,
      shortDescription: product.shortDescription,
      specs: product.specs,
      brand: product.brand,
      image: {
        file: product.imageFile,
        url: uploads.get(product.imageFile)?.url,
      },
    })),
    created: [] as Array<{
      sku: string;
      name: string;
      slug: string;
      category: string;
      superCategory: string;
    }>,
    updated: [] as Array<{
      sku: string;
      name: string;
      slug: string;
      category: string;
      superCategory: string;
    }>,
    errors: [] as string[],
  };

  let createdCount = 0;
  let updatedCount = 0;

  for (const product of products) {
    const category = categoryBySlug.get(product.categorySlug)!;
    const uploaded = uploads.get(product.imageFile);
    if (!uploaded) throw new Error(`No uploaded image for ${product.imageFile}`);
    const images = [
      {
        src: uploaded.url,
        thumbSrc: uploaded.thumbUrl,
        alt: product.name,
      },
    ];
    const gallery = images.map((image) => image.src);
    const primary = images[0];
    const specs = [...product.specs, { label: "Category", value: category.name }];
    const existing = existingByMpn.get(product.sku) ?? null;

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
          const result = await Product.updateOne(
            { _id: existing._id },
            { $set: doc },
            { runValidators: true },
          );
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
        superCategory: product.superCategorySlug,
      });
      if (APPLY || updatedCount <= 5) {
        console.log(`  UPDATE ${product.sku} ${product.name} [${product.categorySlug}]`);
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
      superCategory: product.superCategorySlug,
    });
    if (APPLY || createdCount <= 5) {
      console.log(`  CREATE ${product.sku} ${product.name} [${product.categorySlug}]`);
    }
  }

  report.summary.created = createdCount;
  report.summary.updated = updatedCount;
  report.summary.errors = report.errors.length;

  console.log("\nImport summary:");
  console.log(`  Approved rows: ${approvedRows.length}`);
  console.log(`  Excluded rows: ${excludedRows.length}`);
  console.log(`  ${DRY_RUN ? "Would create" : "Created"}: ${createdCount}`);
  console.log(`  ${DRY_RUN ? "Would update" : "Updated"}: ${updatedCount}`);
  console.log(`  Images: ${DRY_RUN ? `would upload ${neededFiles.length}` : `uploaded ${uploadedCount}, reused ${reusedCount}`}`);
  console.log(`  Errors: ${report.errors.length}`);
  if (categoriesCreated.length > 0) console.log(`  Categories created: ${categoriesCreated.join(", ")}`);

  if (APPLY && report.errors.length === 0) {
    const skuFilter = { mpn: { $in: products.map((product) => product.sku) } };
    const [
      importedProducts,
      activeProducts,
      nullPrice,
      zeroStock,
      outOfStock,
      withImages,
      withCloudinaryImage,
      placeholderCount,
      excludedInDb,
      aggregateCounts,
      imageCountAggregate,
    ] = await Promise.all([
      Product.countDocuments(skuFilter),
      Product.countDocuments({ ...skuFilter, publishStatus: "active" }),
      Product.countDocuments({ ...skuFilter, price: null }),
      Product.countDocuments({ ...skuFilter, stock: 0 }),
      Product.countDocuments({ ...skuFilter, status: "out_of_stock" }),
      Product.countDocuments({ ...skuFilter, "images.0": { $exists: true } }),
      Product.countDocuments({
        ...skuFilter,
        "images.0.src": /^https:\/\/res\.cloudinary\.com\//,
      }),
      Product.countDocuments({
        ...skuFilter,
        $or: [{ image: /placeholder/i }, { "images.src": /placeholder/i }],
      }),
      excludedSkus.length
        ? Product.countDocuments({ mpn: { $in: excludedSkus } })
        : Promise.resolve(0),
      Product.aggregate([
        { $match: skuFilter },
        { $group: { _id: "$category", count: { $sum: 1 } } },
      ]),
      Product.aggregate([
        { $match: skuFilter },
        { $group: { _id: null, images: { $sum: { $size: "$images" } }, products: { $sum: 1 } } },
      ]),
    ]);

    console.log("\nDatabase verification:");
    console.log(`  Series 4 products: ${importedProducts}`);
    console.log(`  Active: ${activeProducts}`);
    console.log(`  Price null: ${nullPrice} | stock 0: ${zeroStock} | out_of_stock: ${outOfStock}`);
    console.log(`  Products with images: ${withImages} | first image on Cloudinary: ${withCloudinaryImage}`);
    console.log(`  Placeholder image references: ${placeholderCount}`);
    console.log(`  Excluded SKUs present in DB: ${excludedInDb}`);
    const imageAggregate = imageCountAggregate[0] as
      | { images?: number; products?: number }
      | undefined;
    console.log(
      `  Stored image attachments: ${imageAggregate?.images ?? 0} across ${imageAggregate?.products ?? 0} products`,
    );

    const idToSlug = new Map(categories.map((category) => [String(category._id), category.slug]));
    for (const slug of categoriesCreated) {
      idToSlug.set(String(categoryBySlug.get(slug)?._id ?? ""), slug);
    }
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
      [`Series 4 products = ${EXPECTED_APPROVED}`, importedProducts === EXPECTED_APPROVED],
      [`active = ${EXPECTED_APPROVED}`, activeProducts === EXPECTED_APPROVED],
      [
        "all products have Cloudinary images",
        withImages === EXPECTED_APPROVED && withCloudinaryImage === EXPECTED_APPROVED,
      ],
      ["no placeholder images", placeholderCount === 0],
      [`stored image attachments = ${EXPECTED_IMAGES}`, (imageAggregate?.images ?? 0) === EXPECTED_IMAGES],
      [
        "per-category counts match",
        [...categoryCounts.entries()].every(([slug, count]) => dbCounts.get(slug) === count),
      ],
      [`excluded SKUs absent (${excludedSkus.length} SKUs)`, excludedInDb === 0],
    ];
    // Pricing and stock are enforced for a fresh import; reruns refresh
    // catalogue content without overwriting manual shop pricing/stock.
    if (createdCount === EXPECTED_APPROVED && updatedCount === 0) {
      checks.push(["all prices null", nullPrice === EXPECTED_APPROVED]);
      checks.push([
        "all stock 0 and out_of_stock",
        zeroStock === EXPECTED_APPROVED && outOfStock === EXPECTED_APPROVED,
      ]);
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
  console.error("Series 4 catalogue import failed:", error instanceof Error ? error.message : error);
  await mongoose.disconnect().catch(() => undefined);
  process.exit(1);
});
