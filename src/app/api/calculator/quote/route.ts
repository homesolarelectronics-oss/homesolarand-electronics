import { NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";
import { z } from "zod";
import { connectToDatabase } from "@/lib/mongodb";
import { Product } from "@/models/Product";
import { Category } from "@/models/Category";
import { Appliance } from "@/models/Appliance";
import { checkRateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/admin/auth";
import { apiError, zodDetails } from "@/lib/api";
import { hasValidOrigin } from "@/lib/request-security";
import { logServerError } from "@/lib/server-log";

const SYSTEM_LOSSES = 0.15;
const BATTERY_DOD = 0.8;
const INVERTER_OVERSIZE = 1.25;
const MAX_DAILY_KWH = 1000;

const quoteSchema = z.object({
  appliances: z
    .array(
      z.object({
        applianceId: z.string().trim().min(1).max(100),
        quantity: z.number().int().min(1).max(100),
        dailyHours: z.number().finite().min(0.1).max(24).optional(),
      }),
    )
    .min(1, "At least one appliance is required")
    .max(50),
  backupHours: z.number().finite().min(1).max(72),
  tariffPerKwh: z.number().finite().min(0).max(100_000),
  roofAreaSqm: z.number().finite().min(0).max(100_000).nullable().optional(),
  roofOrientation: z.string().trim().max(40).nullable().optional(),
  targetMonthlyBill: z.number().finite().min(0).max(1_000_000_000).nullable().optional(),
});

async function getApplianceCatalog() {
  const appliances = await Appliance.find({ active: true })
    .select("_id slug powerWatts dailyHours")
    .lean();
  return appliances.map((appliance) => ({
    id: String(appliance._id),
    slug: appliance.slug,
    powerWatts: appliance.powerWatts,
    dailyHours: appliance.dailyHours,
  }));
}

function calculateDailyConsumption(
  appliances: Array<{ applianceId: string; quantity: number; dailyHours?: number }>,
  catalog: Map<string, { powerWatts: number; dailyHours: number }>,
): number {
  let totalWh = 0;
  for (const item of appliances) {
    const entry = catalog.get(item.applianceId);
    if (!entry) continue;
    const hours = item.dailyHours ?? entry.dailyHours;
    totalWh += entry.powerWatts * hours * item.quantity;
  }
  return totalWh / 1000; // kWh
}

function recommendSystem(dailyConsumptionKwh: number, backupHours: number, peakSunHours = 5): {
  systemKw: number;
  panelCount: number;
  batteryKwh: number;
  inverterKw: number;
} {
  const systemKw = dailyConsumptionKwh / (peakSunHours * (1 - SYSTEM_LOSSES));
  const panelWatts = 550;
  const panelCount = Math.ceil((systemKw * 1000) / panelWatts);
  const batteryKwh = (dailyConsumptionKwh * backupHours) / BATTERY_DOD;
  const inverterKw = systemKw * INVERTER_OVERSIZE;
  return {
    systemKw: Math.round(systemKw * 10) / 10,
    panelCount,
    batteryKwh: Math.round(batteryKwh * 10) / 10,
    inverterKw: Math.round(inverterKw * 10) / 10,
  };
}

type RecommendedProduct = {
  productId: Types.ObjectId;
  variantSku: string;
  quantity: number;
  role: "panel" | "inverter" | "battery" | "accessory";
  name: string;
  price: number;
  image: string;
};

async function selectProducts(
  systemKw: number,
  batteryKwh: number,
  inverterKw: number,
): Promise<RecommendedProduct[]> {
  const categories = await Category.find({
    slug: { $in: ["solar-panels", "inverters", "batteries", "accessories"] },
  })
    .select("_id slug")
    .lean();
  const categoryIdBySlug = new Map(categories.map((category) => [category.slug, category._id]));
  const categoryIds = [...categoryIdBySlug.values()];

  const products = await Product.find({
    category: { $in: categoryIds },
    publishStatus: "active",
  })
    .select("_id name image variants category")
    .lean();

  const byCategory = (slug: string) => {
    const id = categoryIdBySlug.get(slug);
    return id ? products.filter((product) => String(product.category) === String(id)) : [];
  };

  const result: RecommendedProduct[] = [];
  const pushProduct = (
    product: (typeof products)[number],
    variantSku: string,
    quantity: number,
    role: RecommendedProduct["role"],
  ) => {
    const variant = product.variants.find((option) => option.sku === variantSku);
    const price = variant?.price ?? product.price ?? 0;
    result.push({
      productId: product._id,
      variantSku,
      quantity,
      role,
      name: product.name,
      price,
      image: product.image || "",
    });
  };

  const panels = byCategory("solar-panels");
  const panel = panels.find((product) => product.variants.some((variant) => variant.size === "550w"));
  if (panel) {
    const variant = panel.variants.find((option) => option.size === "550w")!;
    pushProduct(panel, variant.sku, Math.max(1, Math.ceil((systemKw * 1000) / 550)), "panel");
  }

  const inverters = byCategory("inverters");
  const inverter = inverters
    .map((product) => {
      const variant = product.variants.find(
        (option) => option.size && Number.parseFloat(option.size) >= inverterKw,
      );
      return variant ? { product, variant, size: Number.parseFloat(variant.size!) } : null;
    })
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))
    .sort((a, b) => a.size - inverterKw - (b.size - inverterKw))[0];
  if (inverter) {
    pushProduct(inverter.product, inverter.variant.sku, 1, "inverter");
  }

  const batteries = byCategory("batteries");
  const battery = batteries
    .map((product) => {
      const variant = product.variants.find(
        (option) => option.size && Number.parseFloat(option.size) >= batteryKwh,
      );
      return variant ? { product, variant, size: Number.parseFloat(variant.size!) } : null;
    })
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))
    .sort((a, b) => a.size - batteryKwh - (b.size - batteryKwh))[0];
  if (battery) {
    pushProduct(battery.product, battery.variant.sku, 1, "battery");
  }

  const accessories = byCategory("accessories");
  const cable = accessories.find((product) =>
    product.variants.some((variant) => variant.sku.includes("CABLE")),
  );
  if (cable) {
    const variant = cable.variants.find((option) => option.sku.includes("CABLE"));
    if (variant) pushProduct(cable, variant.sku, 1, "accessory");
  }

  return result;
}

function determineBudgetTier(cost: number): "starter" | "standard" | "premium" {
  if (cost < 500000) return "starter";
  if (cost < 1500000) return "standard";
  return "premium";
}

export async function POST(request: NextRequest) {
  try {
    if (!hasValidOrigin(request)) {
      return apiError("Cross-site request blocked.", 403);
    }

    const ip = await getClientIp();
    if (!(await checkRateLimit(`calculator:ip:${ip}`, 30, 60 * 1000))) {
      return apiError("Too many calculations. Please try again shortly.", 429);
    }

    const body = await request.json().catch(() => null);
    const parsed = quoteSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Check the calculator inputs and try again.", 422, zodDetails(parsed.error));
    }

    await connectToDatabase();

    const catalogModels = await getApplianceCatalog();
    const catalog = new Map<string, { powerWatts: number; dailyHours: number }>();
    for (const appliance of catalogModels) {
      catalog.set(appliance.slug, { powerWatts: appliance.powerWatts, dailyHours: appliance.dailyHours });
      catalog.set(appliance.id, { powerWatts: appliance.powerWatts, dailyHours: appliance.dailyHours });
    }

    const matched = parsed.data.appliances.filter((item) => catalog.has(item.applianceId));
    if (matched.length === 0) {
      return apiError("None of the selected appliances were recognised.", 422);
    }

    const dailyConsumptionKwh = calculateDailyConsumption(matched, catalog);
    if (!Number.isFinite(dailyConsumptionKwh) || dailyConsumptionKwh <= 0) {
      return apiError("Enter at least one appliance with daily usage.", 422);
    }
    if (dailyConsumptionKwh > MAX_DAILY_KWH) {
      return apiError("The selected appliances exceed the calculator limit.", 422);
    }

    const { systemKw, panelCount, batteryKwh, inverterKw } = recommendSystem(
      dailyConsumptionKwh,
      parsed.data.backupHours,
    );

    const recommendedProducts = await selectProducts(systemKw, batteryKwh, inverterKw);
    const estimatedCost = Math.round(
      recommendedProducts.reduce((total, item) => total + item.price * item.quantity, 0) * 100,
    ) / 100;
    const budgetTier = determineBudgetTier(estimatedCost);

    const tariffSavingsMonthly = dailyConsumptionKwh * 30 * parsed.data.tariffPerKwh;
    const paybackMonths =
      tariffSavingsMonthly > 0 ? Math.round(estimatedCost / tariffSavingsMonthly) : null;

    const result = {
      dailyConsumptionKwh: Math.round(dailyConsumptionKwh * 100) / 100,
      recommendedSystemKw: systemKw,
      panelCount,
      batteryCapacityKwh: batteryKwh,
      inverterSizeKw: inverterKw,
      estimatedCost,
      budgetTier,
      recommendedProducts: recommendedProducts.map((item) => ({
        productId: String(item.productId),
        variantSku: item.variantSku,
        quantity: item.quantity,
        role: item.role,
        name: item.name,
        price: item.price,
        image: item.image,
      })),
      tariffSavingsMonthly: Math.round(tariffSavingsMonthly * 100) / 100,
      paybackMonths,
    };

    return NextResponse.json({ ok: true, result });
  } catch (error) {
    logServerError("calculator:quote", error);
    return NextResponse.json({ ok: false, error: "Failed to calculate quote" }, { status: 500 });
  }
}
