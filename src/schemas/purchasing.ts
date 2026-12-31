import { z } from "zod";
import {
  emailSchema,
  idSchema,
  moneySchema,
  optionalPhoneSchema,
} from "@/schemas/common";

const optionalText = (max: number) => z.string().trim().max(max).default("");

const optionalEmailSchema = z
  .string()
  .trim()
  .max(254)
  .toLowerCase()
  .default("")
  .superRefine((value, context) => {
    if (!value) return;
    const parsed = emailSchema.safeParse(value);
    if (!parsed.success) context.addIssue({ code: "custom", message: "Enter a valid email address." });
  });

export const supplierInputSchema = z.object({
  id: idSchema.optional(),
  name: z.string().trim().min(2, "Enter the supplier name.").max(120, "Supplier name is too long."),
  contactName: optionalText(120),
  phone: optionalPhoneSchema,
  email: optionalEmailSchema,
  address: optionalText(200),
  leadTimeDays: z.coerce
    .number()
    .int("Lead time must be a whole number of days.")
    .min(0, "Lead time cannot be negative.")
    .max(180, "Lead time cannot exceed 180 days.")
    .default(14),
  notes: optionalText(500),
  active: z.boolean().default(true),
});

export const purchaseOrderItemSchema = z.object({
  productId: idSchema,
  quantity: z.coerce
    .number()
    .int("Quantity must be a whole number.")
    .min(1, "Quantity must be at least 1.")
    .max(100_000, "Quantity is too large."),
  unitCost: moneySchema,
});

export const purchaseOrderInputSchema = z.object({
  id: idSchema.optional(),
  supplierId: idSchema,
  expectedAt: z
    .string()
    .trim()
    .max(32)
    .default("")
    .refine((value) => !value || !Number.isNaN(new Date(value).getTime()), "Enter a valid expected date."),
  notes: optionalText(500),
  items: z
    .array(purchaseOrderItemSchema)
    .min(1, "Add at least one product to the purchase order.")
    .max(100, "A purchase order can hold at most 100 lines."),
});

export const recordIdSchema = z.object({ id: idSchema });
