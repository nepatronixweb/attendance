import mongoose from 'mongoose';

const inventoryRecordSchema = new mongoose.Schema(
  {
    componentName: { type: String, required: true, trim: true },
    /** When set, stock was deducted from this catalog product; returns restore stock. */
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'InventoryProduct', default: null },
    quantity: { type: Number, required: true, min: 1 },
    takenBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
    quantityReturned: { type: Number, default: 0, min: 0 },
    /** Date items were taken out */
    date: { type: Date, required: true },
    /** Date returns were last recorded (optional until something is returned) */
    returnDate: { type: Date, default: null },
  },
  { timestamps: true }
);

inventoryRecordSchema.pre('validate', function capReturned(next) {
  if (this.quantityReturned > this.quantity) {
    this.quantityReturned = this.quantity;
  }
  next();
});

export default mongoose.model('InventoryRecord', inventoryRecordSchema);
