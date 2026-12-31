const mongoose = require('mongoose');
const { ORDER_STATUSES } = require('../config/constants');

// Each line keeps a snapshot of the name and price at the time of ordering,
// so later menu price changes don't rewrite old bills.
const orderItemSchema = new mongoose.Schema(
  {
    menuItem: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem', required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: [1, 'Quantity must be at least 1'], max: 50 },
    note: { type: String, trim: true, default: '', maxlength: 200 },
  },
  { _id: false },
);

const orderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, // the customer who placed it
    items: {
      type: [orderItemSchema],
      validate: { validator: (v) => v.length > 0, message: 'An order needs at least one item' },
    },
    subtotal: { type: Number, required: true, min: 0 },
    serviceCharge: { type: Number, required: true, min: 0 },
    salesTax: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    total: { type: Number, required: true, min: 0 },
    promoCode: { type: String, default: null },
    type: { type: String, enum: { values: ['Dine-in', 'Takeaway'], message: 'Type must be Dine-in or Takeaway' }, required: true },
    tableNumber: { type: String, default: null }, // for Dine-in
    pickupTime: { type: String, default: null }, // for Takeaway
    status: { type: String, enum: { values: ORDER_STATUSES, message: 'Invalid order status' }, default: 'Pending' },
    statusHistory: [{ status: String, at: { type: Date, default: Date.now }, _id: false }],
    // Quiz 4: online payment (JazzCash or Safepay sandbox). Cash orders stay "Unpaid" until paid at the counter.
    paymentMethod: { type: String, enum: ['Cash', 'JazzCash', 'Safepay', 'Braintree'], default: 'Cash' },
    paymentStatus: { type: String, enum: ['Unpaid', 'Paid', 'Failed'], default: 'Unpaid' },
    payment: {
      tracker: { type: String, default: null }, // Safepay
      txnRefNo: { type: String, default: null },
      responseCode: { type: String, default: null },
      responseMessage: { type: String, default: null },
      paidAt: { type: Date, default: null },
      checkoutToken: { type: String, default: null, select: false }, // Braintree one-time link
      checkoutExpires: { type: Date, default: null },
    },
  },
  { timestamps: true }, // createdAt and updatedAt are saved automatically
);

module.exports = mongoose.model('Order', orderSchema);
