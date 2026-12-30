const mongoose = require('mongoose');
const { CATEGORIES } = require('../config/constants');

const menuItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Name is required'], trim: true, maxlength: 80 },
    description: { type: String, trim: true, default: '', maxlength: 300 },
    price: { type: Number, required: [true, 'Price is required'], min: [0, 'Price cannot be negative'] },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: { values: CATEGORIES, message: 'Category must be Starters, Mains, Desserts or Drinks' },
    },
    image: { type: String, default: '' }, // optional URL; the app falls back to a category image
    isSpecial: { type: Boolean, default: false },
    isAvailable: { type: Boolean, default: true },
  },
  { timestamps: true },
);

menuItemSchema.index({ category: 1, name: 1 });

module.exports = mongoose.model('MenuItem', menuItemSchema);
