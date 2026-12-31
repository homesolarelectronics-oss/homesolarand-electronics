import { Schema, model, models, type Model, type Types } from "mongoose";

export type SupplierDocument = {
  name: string;
  contactName: string;
  phone: string;
  email: string;
  address: string;
  leadTimeDays: number;
  notes: string;
  active: boolean;
  createdAt?: Date;
  updatedAt?: Date;
};

const supplierSchema = new Schema<SupplierDocument>(
  {
    name: { type: String, required: true, trim: true, unique: true },
    contactName: { type: String, default: "", trim: true },
    phone: { type: String, default: "", trim: true },
    email: { type: String, default: "", trim: true, lowercase: true },
    address: { type: String, default: "", trim: true },
    leadTimeDays: { type: Number, default: 14, min: 0, max: 180 },
    notes: { type: String, default: "", trim: true },
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

supplierSchema.index({ name: "text", contactName: "text", phone: "text", email: "text" });

export const Supplier: Model<SupplierDocument> =
  models.Supplier || model<SupplierDocument>("Supplier", supplierSchema);

export type SupplierLean = SupplierDocument & { _id: Types.ObjectId };
