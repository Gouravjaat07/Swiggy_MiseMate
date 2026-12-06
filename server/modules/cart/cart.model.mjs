import mongoose from 'mongoose';

// User-scoped persistent cart. Stores minimal lines (identity + quantity);
// display snapshots (name, price, images) are rehydrated from the catalog
// and revalidated at checkout, which remains the pricing authority.
const cartLineSchema = new mongoose.Schema(
  {
    menuItemId: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem', required: true },
    quantity: {
      type: Number, required: true, min: 1, max: 10,
      validate: { validator: Number.isInteger, message: 'quantity must be an integer' },
    },
  },
  { _id: false },
);

const cartSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    lines: {
      type: [cartLineSchema],
      default: [],
      validate: { validator: (v) => v.length <= 50, message: 'cart holds at most 50 lines' },
    },
    version: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

cartSchema.index({ userId: 1 }, { unique: true });
cartSchema.index({ updatedAt: -1 });

export const Cart = mongoose.models.Cart || mongoose.model('Cart', cartSchema);
