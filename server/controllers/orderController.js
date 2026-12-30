const mongoose = require('mongoose');
const Order = require('../models/Order');
const MenuItem = require('../models/MenuItem');
const Table = require('../models/Table');
const handleError = require('../utils/handleError');
const {
  ORDER_STATUSES,
  ORDER_TRANSITIONS,
  SERVICE_CHARGE_RATE,
  SALES_TAX_RATE,
  PROMO_CODES,
} = require('../config/constants');

// POST /api/orders  (customer)
// Body: { items: [{ menuItem, quantity, note }], type: "Dine-in"|"Takeaway", tableNumber?, pickupTime?, promoCode? }
async function createOrder(req, res) {
  try {
    const { items, type, tableNumber, pickupTime, promoCode } = req.body || {};

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'An order needs at least one item' });
    }
    if (!['Dine-in', 'Takeaway'].includes(type)) {
      return res.status(400).json({ message: 'Type must be Dine-in or Takeaway' });
    }
    if (type === 'Dine-in') {
      if (!tableNumber) return res.status(400).json({ message: 'Choose a table for a Dine-in order' });
      const table = await Table.findOne({ tableNumber });
      if (!table) return res.status(400).json({ message: `Table ${tableNumber} does not exist` });
    }
    if (type === 'Takeaway' && (!pickupTime || !String(pickupTime).trim())) {
      return res.status(400).json({ message: 'Choose a pickup time for a Takeaway order' });
    }

    for (const line of items) {
      if (!mongoose.isValidObjectId(line?.menuItem)) {
        return res.status(400).json({ message: `Invalid menu item id: "${line?.menuItem}"` });
      }
      if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 50) {
        return res.status(400).json({ message: 'Each quantity must be a whole number from 1 to 50' });
      }
    }

    // SECURITY: the total is always worked out here from the prices stored in the
    // database. Anything the app sends (prices or a total) could have been changed
    // by the user or be out of date after a manager edited a price, so it is ignored.
    const ids = [...new Set(items.map((line) => String(line.menuItem)))];
    const menuItems = await MenuItem.find({ _id: { $in: ids } });
    const byId = new Map(menuItems.map((m) => [String(m._id), m]));

    const orderLines = [];
    for (const line of items) {
      const menuItem = byId.get(String(line.menuItem));
      if (!menuItem) return res.status(404).json({ message: `Menu item ${line.menuItem} not found` });
      if (!menuItem.isAvailable) {
        return res.status(400).json({ message: `"${menuItem.name}" is not available right now. Remove it from your cart.` });
      }
      orderLines.push({
        menuItem: menuItem._id,
        name: menuItem.name,
        price: menuItem.price,
        quantity: line.quantity,
        note: typeof line.note === 'string' ? line.note.trim().slice(0, 200) : '',
      });
    }

    let discountPercent = 0;
    let appliedCode = null;
    if (promoCode) {
      appliedCode = String(promoCode).trim().toUpperCase();
      discountPercent = PROMO_CODES[appliedCode];
      if (!discountPercent) return res.status(400).json({ message: `Promo code "${appliedCode}" is not valid` });
    }

    const subtotal = orderLines.reduce((sum, line) => sum + line.price * line.quantity, 0);
    const serviceCharge = Math.round(subtotal * SERVICE_CHARGE_RATE);
    const salesTax = Math.round(subtotal * SALES_TAX_RATE);
    const discount = Math.round((subtotal * discountPercent) / 100);
    const total = subtotal + serviceCharge + salesTax - discount;

    const order = await Order.create({
      user: req.user._id,
      items: orderLines,
      subtotal,
      serviceCharge,
      salesTax,
      discount,
      total,
      promoCode: appliedCode,
      type,
      tableNumber: type === 'Dine-in' ? tableNumber : null,
      pickupTime: type === 'Takeaway' ? String(pickupTime).trim() : null,
      status: 'Pending',
      statusHistory: [{ status: 'Pending' }],
    });
    return res.status(201).json(order);
  } catch (error) {
    return handleError(res, error);
  }
}

// GET /api/orders/my  (customer) — newest first
async function getMyOrders(req, res) {
  try {
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
    return res.status(200).json(orders);
  } catch (error) {
    return handleError(res, error);
  }
}

// GET /api/orders?status=Pending  (manager) — all orders, with the customer's name
async function getAllOrders(req, res) {
  try {
    const filter = {};
    if (req.query.status) {
      if (!ORDER_STATUSES.includes(req.query.status)) return res.status(400).json({ message: 'Unknown status filter' });
      filter.status = req.query.status;
    }
    const orders = await Order.find(filter).populate('user', 'name email').sort({ createdAt: -1 });
    return res.status(200).json(orders);
  } catch (error) {
    return handleError(res, error);
  }
}

// PATCH /api/orders/:id/status  (manager)  Body: { status }
async function updateOrderStatus(req, res) {
  try {
    const { status } = req.body || {};
    if (!ORDER_STATUSES.includes(status)) {
      return res.status(400).json({ message: `Status must be one of: ${ORDER_STATUSES.join(', ')}` });
    }
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    // Status only moves forward (Pending → Preparing → Ready → Served);
    // Cancelled is allowed only while the order is still Pending.
    const allowed = ORDER_TRANSITIONS[order.status];
    if (!allowed.includes(status)) {
      const hint = allowed.length ? `Allowed next: ${allowed.join(' or ')}.` : 'This order is finished and cannot change.';
      return res.status(400).json({ message: `Cannot change an order from ${order.status} to ${status}. ${hint}` });
    }

    order.status = status;
    order.statusHistory.push({ status });
    await order.save();
    await order.populate('user', 'name email');
    return res.status(200).json(order);
  } catch (error) {
    return handleError(res, error);
  }
}

module.exports = { createOrder, getMyOrders, getAllOrders, updateOrderStatus };
