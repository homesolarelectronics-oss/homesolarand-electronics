import { z } from "zod";
import { idSchema } from "@/schemas/common";
import { MAX_STOCK_MONEY, MAX_STOCK_QUANTITY } from "@/lib/admin/stock";

const optionalMoney = z.number().min(0, "Amount cannot be negative.").max(MAX_STOCK_MONEY, "Amount is too large.").nullable();

export const stockItemFieldsSchema = z.object({
  sku: z.string().trim().max(80, "SKU is too long.").default(""),
  name: z.string().trim().min(2, "Enter an item name.").max(200, "Name is too long."),
  categoryId: z.string().trim().max(80).default(""),
  publishStatus: z.enum(["draft", "active", "archived"]),
  stock: z
    .number()
    .int("Stock must be a whole number.")
    .min(0, "Stock cannot be negative.")
    .max(MAX_STOCK_QUANTITY, "Stock is too large."),
  unit: z
    .string()
    .trim()
    .max(40, "Unit is too long.")
    .default("pcs")
    .transform((value) => value || "pcs"),
  lowStockThreshold: z
    .number()
    .int("Minimum level must be a whole number.")
    .min(0, "Minimum level cannot be negative.")
    .max(1_000_000, "Minimum level is too large.")
    .nullable(),
  costPrice: optionalMoney,
  price: optionalMoney,
  supplier: z.string().trim().max(160, "Supplier is too long.").default(""),
  location: z.string().trim().max(160, "Location is too long.").default(""),
  note: z.string().trim().max(1000, "Notes are too long.").default(""),
});

export const stockItemCreateSchema = stockItemFieldsSchema;

export const stockItemUpdateSchema = stockItemFieldsSchema.extend({
  id: idSchema,
});

export const stockDeleteSchema = z.object({
  id: idSchema,
});

export const stockBulkSchema = z.object({
  ids: z.array(idSchema).min(1, "Select at least one item.").max(500),
  action: z.enum(["publish", "draft", "archive", "restore", "delete"]),
});

const stockImportRowSchema = z.object({
  id: idSchema.optional(),
  sku: z.string().trim().max(80).default(""),
  name: z.string().trim().min(2).max(200),
  category: z.string().trim().max(160).default(""),
  publishStatus: z.enum(["draft", "active", "archived"]).optional(),
  stock: z.number().int().min(0).max(MAX_STOCK_QUANTITY).optional(),
  unit: z.string().trim().max(40).optional(),
  lowStockThreshold: z.number().int().min(0).max(1_000_000).nullable().optional(),
  costPrice: optionalMoney.optional(),
  price: optionalMoney.optional(),
  supplier: z.string().trim().max(160).optional(),
  location: z.string().trim().max(160).optional(),
  note: z.string().trim().max(1000).optional(),
});

export const stockImportSchema = z.object({
  rows: z.array(stockImportRowSchema).min(1, "Add at least one row to import.").max(500, "Import at most 500 rows at a time."),
});
