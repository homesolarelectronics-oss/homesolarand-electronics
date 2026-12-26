import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";
import { Category } from "../src/models/Category";

dotenv.config({ path: ".env.local" });

/**
 * Seeds ONLY the category tree (two super categories + their leaves) into a
 * fresh database. No products, orders, customers, settings or other catalogue
 * data are created or modified.
 *
 * The tree matches the 35 categories used after adding Power Supplies:
 * Electronics and Solar System as the two super categories, with every leaf
 * filed beneath one of them. Safe to re-run: categories are upserted by slug
 * and hand-picked images/banners are preserved.
 *
 * Run with: npm exec tsx scripts/seed-categories-only.ts [--dry-run]
 */

type SeedCategory = {
  name: string;
  slug: string;
  description: string;
  showOnHome: boolean;
  order: number;
  parentSlug: string | null;
  seoTitle: string;
  seoDescription: string;
  noindex: boolean;
  googleProductCategory: string;
};

const imageFor = (slug: string) => `/images/categories/${slug}.jpg`;
const bannerFor = (slug: string) => `/images/categories/banner-${slug}.jpg`;

const SUPERS: SeedCategory[] = [
  {
    "name": "Electronics",
    "slug": "electronics",
    "description": "Components, modules, boards and tools for electronics projects and repairs — sensors, microcontrollers, motors, displays, audio gear and workshop equipment.",
    "showOnHome": false,
    "order": 1,
    "parentSlug": null,
    "seoTitle": "",
    "seoDescription": "",
    "noindex": false,
    "googleProductCategory": ""
  },
  {
    "name": "Solar System",
    "slug": "solar-system",
    "description": "Complete solar power systems: solar panels, batteries, charge controllers, inverters, solar lighting and the accessories that tie a system together.",
    "showOnHome": false,
    "order": 2,
    "parentSlug": null,
    "seoTitle": "",
    "seoDescription": "",
    "noindex": false,
    "googleProductCategory": ""
  }
];

const LEAVES: SeedCategory[] = [
  {
    "name": "Diodes / Rectifiers",
    "slug": "diodes-rectifiers",
    "description": "Diodes and rectifiers for current steering and AC-to-DC conversion, available in multiple voltage and current ratings for power circuits.",
    "showOnHome": true,
    "order": 2,
    "parentSlug": "electronics",
    "seoTitle": "Diodes / Rectifiers",
    "seoDescription": "Diodes / Rectifiers",
    "noindex": false,
    "googleProductCategory": "Diodes / Rectifiers"
  },
  {
    "name": "IGBTs / transistors",
    "slug": "igbts",
    "description": "IGBTs and power transistors built for fast switching and high-current control in inverters, motor drives, and solar power systems.",
    "showOnHome": true,
    "order": 3,
    "parentSlug": "electronics",
    "seoTitle": "IGBTs / transistors",
    "seoDescription": "IGBTs / transistors",
    "noindex": false,
    "googleProductCategory": "IGBTs / transistors"
  },
  {
    "name": "Integrated Circuits",
    "slug": "integrated-circuits",
    "description": "Integrated circuits covering amplifiers, drivers, controllers, and voltage regulators for reliable signal processing and power management.",
    "showOnHome": true,
    "order": 4,
    "parentSlug": "electronics",
    "seoTitle": "",
    "seoDescription": "",
    "noindex": false,
    "googleProductCategory": ""
  },
  {
    "name": "Logic ICs",
    "slug": "logic-ics",
    "description": "Logic ICs including gates, flip-flops, counters, and buffers for digital timing, switching, and signal control in embedded designs.",
    "showOnHome": false,
    "order": 5,
    "parentSlug": "electronics",
    "seoTitle": "",
    "seoDescription": "",
    "noindex": false,
    "googleProductCategory": ""
  },
  {
    "name": "MOSFETs",
    "slug": "mosfets",
    "description": "MOSFETs for efficient high-speed switching and power control, offered in N-channel and P-channel options for demanding circuits.",
    "showOnHome": false,
    "order": 6,
    "parentSlug": "electronics",
    "seoTitle": "MOSFETs",
    "seoDescription": "MOSFETs",
    "noindex": false,
    "googleProductCategory": "MOSFETs"
  },
  {
    "name": "Memory ICs",
    "slug": "memory-ics",
    "description": "Memory ICs including EEPROM, flash, and SRAM devices for dependable data storage in embedded and industrial electronics.",
    "showOnHome": true,
    "order": 7,
    "parentSlug": "electronics",
    "seoTitle": "Memory ICs",
    "seoDescription": "Memory ICs",
    "noindex": false,
    "googleProductCategory": ""
  },
  {
    "name": "Optoelectronics / Sensors",
    "slug": "optoelectronics-sensors",
    "description": "Optoelectronics and sensors such as LEDs, photodiodes, and light detectors for sensing, indication, and signal transmission.",
    "showOnHome": true,
    "order": 8,
    "parentSlug": "electronics",
    "seoTitle": "",
    "seoDescription": "",
    "noindex": false,
    "googleProductCategory": ""
  },
  {
    "name": "Potentiometers",
    "slug": "potentiometers",
    "description": "Potentiometers for precise manual adjustment of resistance, voltage, and signal levels in audio, control, and calibration circuits.",
    "showOnHome": true,
    "order": 9,
    "parentSlug": "electronics",
    "seoTitle": "Potentiometers",
    "seoDescription": "Potentiometers",
    "noindex": false,
    "googleProductCategory": "Potentiometers"
  },
  {
    "name": "Resistors",
    "slug": "resistors",
    "description": "Resistors in assorted values and power ratings for current limiting, voltage division, and stable operation across every circuit.",
    "showOnHome": true,
    "order": 10,
    "parentSlug": "electronics",
    "seoTitle": "Resistors",
    "seoDescription": "Resistors",
    "noindex": false,
    "googleProductCategory": ""
  },
  {
    "name": "Switches",
    "slug": "switches",
    "description": "Switches for dependable control of power and signals, including toggle, push-button, rocker, and slide types for varied applications.",
    "showOnHome": true,
    "order": 11,
    "parentSlug": "electronics",
    "seoTitle": "Switches",
    "seoDescription": "Switches for solar system",
    "noindex": false,
    "googleProductCategory": "Switches"
  },
  {
    "name": "Transistors",
    "slug": "transistors",
    "description": "Transistors for amplification and switching across audio, power, and signal circuits, with trusted part numbers for every project.",
    "showOnHome": true,
    "order": 12,
    "parentSlug": "electronics",
    "seoTitle": "Transistors",
    "seoDescription": "Transistors",
    "noindex": false,
    "googleProductCategory": ""
  },
  {
    "name": "Accessories",
    "slug": "accessories",
    "description": "The cables, mounts, and tools that complete a safe installation.",
    "showOnHome": false,
    "order": 13,
    "parentSlug": "electronics",
    "seoTitle": "",
    "seoDescription": "",
    "noindex": false,
    "googleProductCategory": ""
  },
  {
    "name": "Sensors & Modules",
    "slug": "sensors-modules",
    "description": "Ready-to-use sensor and function modules: temperature, gas, motion, touch, wireless and driver modules.",
    "showOnHome": true,
    "order": 130,
    "parentSlug": "electronics",
    "seoTitle": "",
    "seoDescription": "",
    "noindex": false,
    "googleProductCategory": ""
  },
  {
    "name": "Microcontrollers & Boards",
    "slug": "microcontrollers-boards",
    "description": "Arduino, ESP32, ESP8266, GSM and other development boards and modules for smart projects.",
    "showOnHome": true,
    "order": 140,
    "parentSlug": "electronics",
    "seoTitle": "",
    "seoDescription": "",
    "noindex": false,
    "googleProductCategory": ""
  },
  {
    "name": "Motors & Pumps",
    "slug": "motors-pumps",
    "description": "Stepper motors, servo motors and DC water pumps for automation and projects.",
    "showOnHome": true,
    "order": 150,
    "parentSlug": "electronics",
    "seoTitle": "",
    "seoDescription": "",
    "noindex": false,
    "googleProductCategory": ""
  },
  {
    "name": "Displays",
    "slug": "displays",
    "description": "LCD screens, TV backlight strips, booster boards and display accessories.",
    "showOnHome": true,
    "order": 160,
    "parentSlug": "electronics",
    "seoTitle": "",
    "seoDescription": "",
    "noindex": false,
    "googleProductCategory": ""
  },
  {
    "name": "Audio",
    "slug": "audio",
    "description": "Speakers, woofers, tweeters, microphones, amplifiers, radios, headsets and stands.",
    "showOnHome": true,
    "order": 170,
    "parentSlug": "electronics",
    "seoTitle": "",
    "seoDescription": "",
    "noindex": false,
    "googleProductCategory": ""
  },
  {
    "name": "Tools & Equipment",
    "slug": "tools-equipment",
    "description": "Soldering stations, rework tools, multimeters, screwdrivers, pliers and workshop supplies.",
    "showOnHome": true,
    "order": 180,
    "parentSlug": "electronics",
    "seoTitle": "",
    "seoDescription": "",
    "noindex": false,
    "googleProductCategory": ""
  },
  {
    "name": "Home & Kitchen",
    "slug": "home-appliances",
    "description": "Household appliances and accessories: irons, kettles, fridge guards, safes.",
    "showOnHome": true,
    "order": 190,
    "parentSlug": "electronics",
    "seoTitle": "",
    "seoDescription": "",
    "noindex": false,
    "googleProductCategory": ""
  },
  {
    "name": "Capacitors",
    "slug": "capacitors",
    "description": "Electrolytic, ceramic and film capacitors for power supplies, audio and motor circuits.",
    "showOnHome": true,
    "order": 195,
    "parentSlug": "electronics",
    "seoTitle": "",
    "seoDescription": "",
    "noindex": false,
    "googleProductCategory": ""
  },
  {
    "name": "Voltage Regulators",
    "slug": "voltage-regulators",
    "description": "Fixed and adjustable voltage regulator ICs and modules: three-terminal regulators, negative regulators and step-down switching regulators.",
    "showOnHome": false,
    "order": 205,
    "parentSlug": "electronics",
    "seoTitle": "",
    "seoDescription": "",
    "noindex": false,
    "googleProductCategory": ""
  },
  {
    "name": "Inductors",
    "slug": "inductors",
    "description": "Toroid, axial and SMD power inductors for filtering, energy storage and power conversion — from 1µH signal chokes to 330µH wound coils.",
    "showOnHome": true,
    "order": 215,
    "parentSlug": "electronics",
    "seoTitle": "",
    "seoDescription": "",
    "noindex": false,
    "googleProductCategory": ""
  },
  {
    "name": "Power Supplies",
    "slug": "power-supplies",
    "description": "DC-DC converters, power inverters and bench power modules for powering, converting and testing electronics.",
    "showOnHome": true,
    "order": 220,
    "parentSlug": "electronics",
    "seoTitle": "",
    "seoDescription": "",
    "noindex": false,
    "googleProductCategory": ""
  },
  {
    "name": "Solar Panels",
    "slug": "solar-panels",
    "description": "High-efficiency panels built to turn sunlight into dependable power.",
    "showOnHome": true,
    "order": 1,
    "parentSlug": "solar-system",
    "seoTitle": "",
    "seoDescription": "",
    "noindex": false,
    "googleProductCategory": ""
  },
  {
    "name": "Inverters",
    "slug": "inverters",
    "description": "Clean, stable conversion for homes, offices, and off-grid systems.",
    "showOnHome": true,
    "order": 2,
    "parentSlug": "solar-system",
    "seoTitle": "",
    "seoDescription": "",
    "noindex": false,
    "googleProductCategory": ""
  },
  {
    "name": "Batteries",
    "slug": "batteries",
    "description": "Reliable storage that keeps your energy available day and night.",
    "showOnHome": true,
    "order": 3,
    "parentSlug": "solar-system",
    "seoTitle": "",
    "seoDescription": "",
    "noindex": false,
    "googleProductCategory": ""
  },
  {
    "name": "Lighting",
    "slug": "lighting",
    "description": "Solar-powered lighting for indoors, outdoors, and everything between.",
    "showOnHome": false,
    "order": 4,
    "parentSlug": "solar-system",
    "seoTitle": "",
    "seoDescription": "",
    "noindex": false,
    "googleProductCategory": ""
  },
  {
    "name": "Water Heating",
    "slug": "water-heating",
    "description": "Efficient solar water heating for comfortable, lower-cost living.",
    "showOnHome": false,
    "order": 5,
    "parentSlug": "solar-system",
    "seoTitle": "",
    "seoDescription": "",
    "noindex": false,
    "googleProductCategory": ""
  },
  {
    "name": "Solar Batteries",
    "slug": "solar-batteries",
    "description": "Lithium and lead-acid batteries for solar storage and backup power.",
    "showOnHome": true,
    "order": 30,
    "parentSlug": "solar-system",
    "seoTitle": "",
    "seoDescription": "",
    "noindex": false,
    "googleProductCategory": ""
  },
  {
    "name": "Charge Controllers",
    "slug": "charge-controllers",
    "description": "MPPT and PWM solar charge controllers that keep batteries safely charged.",
    "showOnHome": true,
    "order": 40,
    "parentSlug": "solar-system",
    "seoTitle": "",
    "seoDescription": "",
    "noindex": false,
    "googleProductCategory": ""
  },
  {
    "name": "Solar Inverters",
    "slug": "solar-inverters",
    "description": "Power inverters and inverter chargers that turn battery or solar DC into AC power.",
    "showOnHome": true,
    "order": 50,
    "parentSlug": "solar-system",
    "seoTitle": "",
    "seoDescription": "",
    "noindex": false,
    "googleProductCategory": ""
  },
  {
    "name": "Solar Lighting",
    "slug": "solar-lighting",
    "description": "Solar street lamps, flood lights and portable LED lights for indoor and outdoor use.",
    "showOnHome": true,
    "order": 60,
    "parentSlug": "solar-system",
    "seoTitle": "",
    "seoDescription": "",
    "noindex": false,
    "googleProductCategory": ""
  },
  {
    "name": "Solar Accessories",
    "slug": "solar-accessories",
    "description": "Battery management systems, changeover switches, cables and mounting hardware for solar systems.",
    "showOnHome": true,
    "order": 70,
    "parentSlug": "solar-system",
    "seoTitle": "",
    "seoDescription": "",
    "noindex": false,
    "googleProductCategory": ""
  }
];

const APPLY = !process.argv.includes("--dry-run");

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is missing from .env.local");

  // The artwork is served locally from public/, so make sure it is present.
  for (const category of [...SUPERS, ...LEAVES]) {
    for (const asset of [imageFor(category.slug), bannerFor(category.slug)]) {
      if (!fs.existsSync(path.join("public", asset))) {
        throw new Error(`Missing category artwork: public${asset}`);
      }
    }
  }

  console.log(`Mode: ${APPLY ? "APPLY" : "DRY RUN"}`);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 12000 });
  console.log("Connected.");

  const idsBySlug = new Map<string, mongoose.Types.ObjectId>();

  const upsert = async (seed: SeedCategory, parentId: mongoose.Types.ObjectId | null) => {
    const existing = await Category.findOne({ slug: seed.slug }).select("_id image bannerImage").lean();
    if (!APPLY) {
      console.log(`  ${existing ? "=" : "+"} ${seed.name} (${seed.slug})${seed.parentSlug ? ` -> ${seed.parentSlug}` : ""}`);
      idsBySlug.set(seed.slug, existing?._id ?? new mongoose.Types.ObjectId());
      return;
    }

    if (existing) {
      const update: Record<string, unknown> = {
        name: seed.name,
        description: seed.description,
        showOnHome: seed.showOnHome,
        order: seed.order,
        parent: parentId,
        active: true,
        seoTitle: seed.seoTitle,
        seoDescription: seed.seoDescription,
        noindex: seed.noindex,
        googleProductCategory: seed.googleProductCategory,
      };
      if (!existing.image) update.image = imageFor(seed.slug);
      if (!existing.bannerImage) update.bannerImage = bannerFor(seed.slug);
      await Category.updateOne({ _id: existing._id }, { $set: update });
      idsBySlug.set(seed.slug, existing._id as mongoose.Types.ObjectId);
      console.log(`  = ${seed.name} (${seed.slug})`);
      return;
    }

    const created = await Category.create({
      name: seed.name,
      slug: seed.slug,
      slugHistory: [],
      description: seed.description,
      image: imageFor(seed.slug),
      bannerImage: bannerFor(seed.slug),
      showOnHome: seed.showOnHome,
      order: seed.order,
      active: true,
      seoTitle: seed.seoTitle,
      seoDescription: seed.seoDescription,
      noindex: seed.noindex,
      googleProductCategory: seed.googleProductCategory,
      parent: parentId,
    });
    idsBySlug.set(seed.slug, created._id as mongoose.Types.ObjectId);
    console.log(`  + ${seed.name} (${seed.slug})`);
  };

  // 1. Super categories (no parent).
  for (const superCategory of SUPERS) await upsert(superCategory, null);

  // 2. Leaf categories under their super category.
  for (const leaf of LEAVES) {
    if (!leaf.parentSlug) throw new Error(`Leaf "${leaf.slug}" is missing parentSlug`);
    const parentId = idsBySlug.get(leaf.parentSlug);
    if (!parentId) throw new Error(`Parent "${leaf.parentSlug}" is missing for "${leaf.slug}"`);
    await upsert(leaf, parentId);
  }

  if (!APPLY) {
    await mongoose.disconnect();
    console.log("Dry run complete. Nothing written.");
    return;
  }

  // Create the collection indexes (unique slug, active/order, parent, slugHistory).
  await Category.syncIndexes();

  const all = await Category.find({}).sort({ order: 1, name: 1 }).lean();
  const byParent = new Map<string, typeof all>();
  for (const category of all) {
    const key = String(category.parent ?? "");
    byParent.set(key, [...(byParent.get(key) ?? []), category]);
  }

  console.log(`\nCategory tree (${all.length} categories):`);
  const printNode = (category: (typeof all)[number], depth: number) => {
    const children = byParent.get(String(category._id)) ?? [];
    console.log(`${"  ".repeat(depth)}- ${category.name} (${category.slug}) [order ${category.order}]${children.length ? ` [${children.length} sub]` : ""}`);
    for (const child of children) printNode(child, depth + 1);
  };
  for (const root of (byParent.get("") ?? []).sort((a, b) => (a.order ?? 0) - (b.order ?? 0))) {
    printNode(root, 0);
  }

  const indexes = await Category.collection.indexes();
  console.log(`\nIndexes on categories: ${indexes.map((i) => i.name).join(", ")}`);
  console.log(`Total categories: ${all.length} (expected ${SUPERS.length + LEAVES.length})`);

  await mongoose.disconnect();
  console.log("\nDone. No products were created.");
}

main().catch(async (error) => {
  console.error("Category seed failed:", error instanceof Error ? error.message : error);
  await mongoose.disconnect().catch(() => undefined);
  process.exit(1);
});
