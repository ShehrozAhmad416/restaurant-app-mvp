// Date helpers. Dates are stored as "YYYY-MM-DD" and slots as "HH:00",
// interpreted in the restaurant's local time (the server's time zone).

const toISODate = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const addDays = (date, days) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};

const slotToDate = (isoDate, timeSlot) => {
  const [y, m, d] = isoDate.split('-').map(Number);
  const [h, min] = timeSlot.split(':').map(Number);
  return new Date(y, m - 1, d, h, min, 0, 0);
};

const isValidISODate = (iso) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return false;
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
};

const isPastDate = (iso, now = new Date()) => iso < toISODate(now);

const isAtLeastOneHourAhead = (iso, timeSlot, now = new Date()) =>
  slotToDate(iso, timeSlot).getTime() - now.getTime() >= 60 * 60 * 1000;

module.exports = { toISODate, addDays, slotToDate, isValidISODate, isPastDate, isAtLeastOneHourAhead };
