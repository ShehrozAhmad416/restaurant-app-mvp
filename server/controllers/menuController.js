const MenuItem = require('../models/MenuItem');
const handleError = require('../utils/handleError');
const { CATEGORIES } = require('../config/constants');

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const EDITABLE_FIELDS = ['name', 'description', 'price', 'category', 'image', 'isSpecial', 'isAvailable'];

// Checks the body for POST (all required fields) or PUT (only the fields sent).
function validateMenuBody(body, { partial }) {
  const errors = [];
  if (!partial || body.name !== undefined) {
    if (typeof body.name !== 'string' || !body.name.trim()) errors.push('Name is required');
  }
  if (!partial || body.price !== undefined) {
    if (typeof body.price !== 'number' || Number.isNaN(body.price)) errors.push('Price must be a number');
    else if (body.price < 0) errors.push('Price cannot be negative');
  }
  if (!partial || body.category !== undefined) {
    if (!CATEGORIES.includes(body.category)) errors.push(`Category must be one of: ${CATEGORIES.join(', ')}`);
  }
  ['isSpecial', 'isAvailable'].forEach((key) => {
    if (body[key] !== undefined && typeof body[key] !== 'boolean') errors.push(`${key} must be true or false`);
  });
  return errors;
}

const pick = (body) =>
  Object.fromEntries(Object.entries(body || {}).filter(([key]) => EDITABLE_FIELDS.includes(key)));

// GET /api/menu?category=Mains&search=biryani  (public)
async function getMenu(req, res) {
  try {
    const { category, search } = req.query;
    const filter = {};
    if (category && category !== 'All') {
      if (!CATEGORIES.includes(category)) {
        return res.status(400).json({ message: `Unknown category "${category}"` });
      }
      filter.category = category;
    }
    if (search && search.trim()) {
      filter.name = { $regex: escapeRegex(search.trim()), $options: 'i' }; // not case sensitive
    }
    const items = await MenuItem.find(filter).sort({ category: 1, name: 1 });
    return res.status(200).json(items);
  } catch (error) {
    return handleError(res, error);
  }
}

// GET /api/menu/:id  (public)
async function getMenuItem(req, res) {
  try {
    const item = await MenuItem.findById(req.params.id);
    if (!item) return res.status(404).json({ message: 'Menu item not found' });
    return res.status(200).json(item);
  } catch (error) {
    return handleError(res, error);
  }
}

// POST /api/menu  (manager)
async function createMenuItem(req, res) {
  try {
    const body = pick(req.body);
    const errors = validateMenuBody(body, { partial: false });
    if (errors.length) return res.status(400).json({ message: errors.join('. '), errors });
    const item = await MenuItem.create(body);
    return res.status(201).json(item);
  } catch (error) {
    return handleError(res, error);
  }
}

// PUT /api/menu/:id  (manager) — send only the fields to change, e.g. { "price": 1200 }
async function updateMenuItem(req, res) {
  try {
    const body = pick(req.body);
    if (Object.keys(body).length === 0) return res.status(400).json({ message: 'Nothing to update' });
    const errors = validateMenuBody(body, { partial: true });
    if (errors.length) return res.status(400).json({ message: errors.join('. '), errors });

    const item = await MenuItem.findByIdAndUpdate(req.params.id, body, { returnDocument: 'after', runValidators: true });
    if (!item) return res.status(404).json({ message: 'Menu item not found' });
    return res.status(200).json(item);
  } catch (error) {
    return handleError(res, error);
  }
}

// DELETE /api/menu/:id  (manager)
async function deleteMenuItem(req, res) {
  try {
    const item = await MenuItem.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ message: 'Menu item not found' });
    return res.status(200).json({ message: `Deleted "${item.name}"`, id: item._id });
  } catch (error) {
    return handleError(res, error);
  }
}

module.exports = { getMenu, getMenuItem, createMenuItem, updateMenuItem, deleteMenuItem };
