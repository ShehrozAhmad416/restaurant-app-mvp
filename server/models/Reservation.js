const mongoose = require('mongoose');
const { RESERVATION_STATUSES, TIME_SLOTS, MIN_PARTY, MAX_PARTY, PK_MOBILE_REGEX } = require('../config/constants');

const reservationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, // who booked
    table: { type: mongoose.Schema.Types.ObjectId, ref: 'Table', required: true }, // which table is held
    name: { type: String, required: [true, 'Name is required'], trim: true },
    phone: { type: String, required: [true, 'Phone is required'], match: [PK_MOBILE_REGEX, 'Phone must be 03XX-XXXXXXX'] },
    date: { type: String, required: [true, 'Date is required'], match: [/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'] },
    timeSlot: { type: String, required: [true, 'Time slot is required'], enum: { values: TIME_SLOTS, message: 'Time slot must be between 12:00 and 22:00' } },
    partySize: { type: Number, required: true, min: [MIN_PARTY, 'Party size must be at least 1'], max: [MAX_PARTY, 'Party size cannot be more than 12'] },
    status: { type: String, enum: RESERVATION_STATUSES, default: 'Pending' },
  },
  { timestamps: true }, // createdAt and updatedAt are saved automatically
);

// Fast lookup for "is this table free at this date and time?"
reservationSchema.index({ table: 1, date: 1, timeSlot: 1 });

module.exports = mongoose.model('Reservation', reservationSchema);
