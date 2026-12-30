// Business rules shared by models and controllers.

const ROLES = ['customer', 'manager'];
const CATEGORIES = ['Starters', 'Mains', 'Desserts', 'Drinks'];

const ORDER_STATUSES = ['Pending', 'Preparing', 'Ready', 'Served', 'Cancelled'];
// Status can only move forward. Cancelled is allowed only while the order is Pending.
const ORDER_TRANSITIONS = {
  Pending: ['Preparing', 'Cancelled'],
  Preparing: ['Ready'],
  Ready: ['Served'],
  Served: [],
  Cancelled: [],
};

const RESERVATION_STATUSES = ['Pending', 'Accepted', 'Declined', 'Cancelled'];
// Bookings in these states hold the table.
const ACTIVE_RESERVATION_STATUSES = ['Pending', 'Accepted'];

const TIME_SLOTS = ['12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00', '22:00'];
const MIN_PARTY = 1;
const MAX_PARTY = 12;

const SERVICE_CHARGE_RATE = 0.05; // 5 percent
const SALES_TAX_RATE = 0.15; // 15 percent
const PROMO_CODES = { WELCOME10: 10, FEAST20: 20 };

const PK_MOBILE_REGEX = /^03\d{2}-\d{7}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_REGEX = /^(?=.*\d).{8,}$/;

module.exports = {
  ROLES,
  CATEGORIES,
  ORDER_STATUSES,
  ORDER_TRANSITIONS,
  RESERVATION_STATUSES,
  ACTIVE_RESERVATION_STATUSES,
  TIME_SLOTS,
  MIN_PARTY,
  MAX_PARTY,
  SERVICE_CHARGE_RATE,
  SALES_TAX_RATE,
  PROMO_CODES,
  PK_MOBILE_REGEX,
  EMAIL_REGEX,
  PASSWORD_REGEX,
};
