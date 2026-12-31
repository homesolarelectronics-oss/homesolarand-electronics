import { Schema, model, models, type Model, type Types } from "mongoose";

export type PurchaseOrderStatus = "ordered" | "received" | "cancelled";

export type PurchaseOrderItem = {
  productId: Types.ObjectId;
  name: string;
  sku: string;
  quantity: number;
  receivedQuantity: number;
  unitCost: number;
};

export type PurchaseOrderDocument = {
  orderNumber: string;
  supplierId: Types.ObjectId;
  status: PurchaseOrderStatus;
  items: PurchaseOrderItem[];
  total: number;
  expectedAt?: Date | null;
  notes: string;
  createdBy: string;
  orderedAt?: Date | null;
  receivedAt?: Date | null;
  cancelledAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
};

const purchaseOrderItemSchema = new Schema<PurchaseOrderItem>(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    name: { type: String, required: true },
    sku: { type: String, default: "" },
    quantity: { type: Number, required: true, min: 1 },
    receivedQuantity: { type: Number, default: 0, min: 0 },
    unitCost: { type: Number, default: 0, min: 0 },
  },
  { _id: false },
);

const purchaseOrderSchema = new Schema<PurchaseOrderDocument>(
  {
    orderNumber: { type: String, required: true, unique: true },
    supplierId: { type: Schema.Types.ObjectId, ref: "Supplier", required: true, index: true },
    status: {
      type: String,
      enum: ["ordered", "received", "cancelled"],
      default: "ordered",
      index: true,
    },
    items: { type: [purchaseOrderItemSchema], default: [] },
    total: { type: Number, default: 0, min: 0 },
    expectedAt: { type: Date, default: null },
    notes: { type: String, default: "" },
    createdBy: { type: String, default: "" },
    orderedAt: { type: Date, default: null },
    receivedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
  },
  { timestamps: true },
);

purchaseOrderSchema.index({ createdAt: -1 });
purchaseOrderSchema.index({ status: 1, expectedAt: 1 });

export const PurchaseOrder: Model<PurchaseOrderDocument> =
  models.PurchaseOrder || model<PurchaseOrderDocument>("PurchaseOrder", purchaseOrderSchema);
