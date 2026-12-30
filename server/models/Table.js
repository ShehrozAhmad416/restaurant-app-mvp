const mongoose = require('mongoose');

const tableSchema = new mongoose.Schema({
  tableNumber: { type: String, required: [true, 'Table number is required'], unique: true, trim: true }, // e.g. "T1"
  seats: { type: Number, required: [true, 'Seats are required'], min: [1, 'A table needs at least 1 seat'], max: 20 },
  area: { type: String, trim: true, default: 'Main hall' },
});

module.exports = mongoose.model('Table', tableSchema);
