const Table = require('../models/Table');
const handleError = require('../utils/handleError');
const { PROMO_CODES } = require('../config/constants');

// GET /api/tables  (public) — the floor plan, used by the Dine-in table picker.
async function getTables(req, res) {
  try {
    const tables = await Table.find().sort({ tableNumber: 1 });
    return res.status(200).json(tables);
  } catch (error) {
    return handleError(res, error);
  }
}

// POST /api/promo/validate  (public)  Body: { code }
// The app asks the server so promo codes live in one place.
async function validatePromo(req, res) {
  try {
    const code = String(req.body?.code || '').trim().toUpperCase();
    if (!code) return res.status(400).json({ message: 'Enter a promo code' });
    const discountPercent = PROMO_CODES[code];
    if (!discountPercent) return res.status(400).json({ message: `"${code}" isn't a valid code. Try WELCOME10 or FEAST20.` });
    return res.status(200).json({ code, discountPercent });
  } catch (error) {
    return handleError(res, error);
  }
}

module.exports = { getTables, validatePromo };
