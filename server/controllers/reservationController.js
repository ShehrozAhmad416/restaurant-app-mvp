const mongoose = require('mongoose');
const Reservation = require('../models/Reservation');
const Table = require('../models/Table');
const handleError = require('../utils/handleError');
const {
  ACTIVE_RESERVATION_STATUSES,
  TIME_SLOTS,
  MIN_PARTY,
  MAX_PARTY,
  PK_MOBILE_REGEX,
} = require('../config/constants');
const { isValidISODate, isPastDate, isAtLeastOneHourAhead } = require('../utils/date');

// Table ids already held (Pending or Accepted) at a date and time.
async function bookedTableIds(date, timeSlot) {
  const active = await Reservation.find({ date, timeSlot, status: { $in: ACTIVE_RESERVATION_STATUSES } }).select('table');
  return new Set(active.map((r) => String(r.table)));
}

// GET /api/reservations/availability?date=YYYY-MM-DD&partySize=4  (public)
// For each slot: is it bookable, and which (smallest) table would be used.
async function getAvailability(req, res) {
  try {
    const { date } = req.query;
    const partySize = Number(req.query.partySize || 2);
    if (!isValidISODate(date)) return res.status(400).json({ message: 'date must be YYYY-MM-DD' });
    if (!Number.isInteger(partySize) || partySize < MIN_PARTY || partySize > MAX_PARTY) {
      return res.status(400).json({ message: 'partySize must be between 1 and 12' });
    }

    const tables = await Table.find({ seats: { $gte: partySize } }).sort({ seats: 1, tableNumber: 1 });
    const active = await Reservation.find({ date, status: { $in: ACTIVE_RESERVATION_STATUSES } }).select('table timeSlot');

    const slots = TIME_SLOTS.map((timeSlot) => {
      const booked = new Set(active.filter((r) => r.timeSlot === timeSlot).map((r) => String(r.table)));
      const free = tables.find((t) => !booked.has(String(t._id))) || null;
      const tooSoon = isPastDate(date) || !isAtLeastOneHourAhead(date, timeSlot);
      return {
        timeSlot,
        available: Boolean(free) && !tooSoon,
        reason: tooSoon ? 'Less than 1 hour away' : free ? null : 'Fully booked for this party size',
        table: free ? { id: free._id, tableNumber: free.tableNumber, seats: free.seats, area: free.area } : null,
      };
    });
    return res.status(200).json({ date, partySize, slots });
  } catch (error) {
    return handleError(res, error);
  }
}

// POST /api/reservations  (customer)
// Body: { date, timeSlot, partySize, phone, name?, table? (Table id) }
async function createReservation(req, res) {
  try {
    const { date, timeSlot, phone } = req.body || {};
    const partySize = Number(req.body?.partySize);
    const name = (req.body?.name || req.user.name || '').trim();

    if (!isValidISODate(date)) return res.status(400).json({ message: 'Date must be a real date in YYYY-MM-DD format' });
    if (isPastDate(date)) return res.status(400).json({ message: 'The date cannot be in the past' });
    if (!TIME_SLOTS.includes(timeSlot)) return res.status(400).json({ message: 'Time slot must be on the hour from 12:00 to 22:00' });
    if (!isAtLeastOneHourAhead(date, timeSlot)) return res.status(400).json({ message: 'Bookings must be at least 1 hour ahead' });
    if (!Number.isInteger(partySize) || partySize < MIN_PARTY || partySize > MAX_PARTY) {
      return res.status(400).json({ message: 'Party size must be between 1 and 12' });
    }
    if (!PK_MOBILE_REGEX.test(String(phone || '').trim())) return res.status(400).json({ message: 'Phone must be in the format 03XX-XXXXXXX' });
    if (!name) return res.status(400).json({ message: 'Name is required' });

    const booked = await bookedTableIds(date, timeSlot);
    let table;

    if (req.body.table) {
      // The app asked for a specific table: check it exists, is big enough and is free.
      if (!mongoose.isValidObjectId(req.body.table)) return res.status(400).json({ message: 'Invalid table id' });
      table = await Table.findById(req.body.table);
      if (!table) return res.status(404).json({ message: 'Table not found' });
      if (table.seats < partySize) {
        return res.status(400).json({ message: `Table ${table.tableNumber} seats only ${table.seats}` });
      }
      if (booked.has(String(table._id))) {
        return res.status(409).json({ message: `Table ${table.tableNumber} is already booked on ${date} at ${timeSlot}` });
      }
    } else {
      // No table given: pick the smallest free table with enough seats.
      const candidates = await Table.find({ seats: { $gte: partySize } }).sort({ seats: 1, tableNumber: 1 });
      table = candidates.find((t) => !booked.has(String(t._id)));
      if (!table) {
        return res.status(409).json({ message: `No table for ${partySize} is free on ${date} at ${timeSlot}` });
      }
    }

    const reservation = await Reservation.create({
      user: req.user._id,
      table: table._id,
      name,
      phone: String(phone).trim(),
      date,
      timeSlot,
      partySize,
      status: 'Pending',
    });
    await reservation.populate('table', 'tableNumber seats area');
    return res.status(201).json(reservation);
  } catch (error) {
    return handleError(res, error);
  }
}

// GET /api/reservations/my  (customer)
async function getMyReservations(req, res) {
  try {
    const list = await Reservation.find({ user: req.user._id })
      .populate('table', 'tableNumber seats area')
      .sort({ date: 1, timeSlot: 1 });
    return res.status(200).json(list);
  } catch (error) {
    return handleError(res, error);
  }
}

// GET /api/reservations?status=Pending&date=YYYY-MM-DD  (manager)
async function getAllReservations(req, res) {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.date) filter.date = req.query.date;
    const list = await Reservation.find(filter)
      .populate('table', 'tableNumber seats area')
      .populate('user', 'name email')
      .sort({ date: 1, timeSlot: 1 });
    return res.status(200).json(list);
  } catch (error) {
    return handleError(res, error);
  }
}

// PATCH /api/reservations/:id  (manager)  Body: { status: "Accepted" | "Declined" }
async function respondToReservation(req, res) {
  try {
    const { status } = req.body || {};
    if (!['Accepted', 'Declined'].includes(status)) {
      return res.status(400).json({ message: 'Status must be Accepted or Declined' });
    }
    const reservation = await Reservation.findById(req.params.id);
    if (!reservation) return res.status(404).json({ message: 'Reservation not found' });
    if (reservation.status !== 'Pending') {
      return res.status(400).json({ message: `Only Pending bookings can be answered (this one is ${reservation.status})` });
    }
    reservation.status = status;
    await reservation.save();
    await reservation.populate([{ path: 'table', select: 'tableNumber seats area' }, { path: 'user', select: 'name email' }]);
    return res.status(200).json(reservation);
  } catch (error) {
    return handleError(res, error);
  }
}

// PATCH /api/reservations/:id/cancel  (customer, own booking only)
async function cancelReservation(req, res) {
  try {
    const reservation = await Reservation.findById(req.params.id);
    if (!reservation) return res.status(404).json({ message: 'Reservation not found' });
    if (String(reservation.user) !== String(req.user._id)) {
      return res.status(403).json({ message: 'You can only cancel your own bookings' });
    }
    if (!ACTIVE_RESERVATION_STATUSES.includes(reservation.status)) {
      return res.status(400).json({ message: `This booking is already ${reservation.status}` });
    }
    reservation.status = 'Cancelled';
    await reservation.save();
    await reservation.populate('table', 'tableNumber seats area');
    return res.status(200).json(reservation);
  } catch (error) {
    return handleError(res, error);
  }
}

module.exports = {
  getAvailability,
  createReservation,
  getMyReservations,
  getAllReservations,
  respondToReservation,
  cancelReservation,
};
