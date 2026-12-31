import { Schema, model, models, type Model, type Types } from "mongoose";

export type StockAlertDocument = {
  productId: Types.ObjectId;
  variantSku: string;
  productName: string;
  threshold: number;
  lastStock: number;
  lastAlertedAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
};

const stockAlertSchema = new Schema<StockAlertDocument>(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    variantSku: { type: String, default: "" },
    productName: { type: String, default: "" },
    threshold: { type: Number, default: 5 },
    lastStock: { type: Number, default: 0 },
    lastAlertedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

stockAlertSchema.index({ productId: 1, variantSku: 1 }, { unique: true });

export const StockAlert: Model<StockAlertDocument> =
  models.StockAlert || model<StockAlertDocument>("StockAlert", stockAlertSchema);
