import mongoose from 'mongoose';
import { DEPARTMENT_VALUES } from '../constants/departments.js';

const inventoryProductSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true, enum: DEPARTMENT_VALUES },
    stockQuantity: { type: Number, required: true, min: 0, default: 0 },
    unitPrice: { type: Number, required: true, min: 0, default: 0 },
    supplier: { type: String, trim: true, default: '' },
    dateAdded: { type: Date, required: true },
  },
  { timestamps: true }
);

inventoryProductSchema.index({ name: 1 });

export default mongoose.model('InventoryProduct', inventoryProductSchema);
