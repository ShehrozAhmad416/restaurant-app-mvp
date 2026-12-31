import api from './client';
import { categoryImages } from '../data/categories';

// Small adapters: the server uses MongoDB's "_id"; the screens use "id".

export const toMenuItem = (doc) => ({
  id: doc._id,
  name: doc.name,
  description: doc.description,
  price: doc.price,
  category: doc.category,
  image: doc.image ? { uri: doc.image } : categoryImages[doc.category],
  isSpecial: doc.isSpecial,
  isAvailable: doc.isAvailable,
});

export const toOrder = (doc) => ({
  id: doc._id,
  customerName: doc.user?.name || 'Customer',
  customerEmail: doc.user?.email,
  items: doc.items.map((line, index) => ({ ...line, id: `${line.menuItem}-${index}` })),
  subtotal: doc.subtotal,
  serviceCharge: doc.serviceCharge,
  salesTax: doc.salesTax,
  discount: doc.discount,
  total: doc.total,
  promoCode: doc.promoCode,
  type: doc.type,
  tableId: doc.tableNumber,
  pickupTime: doc.pickupTime,
  status: doc.status,
  paymentMethod: doc.paymentMethod || 'Cash',
  paymentStatus: doc.paymentStatus || 'Unpaid',
  payment: doc.payment || null,
  createdAt: new Date(doc.createdAt).getTime(),
  updatedAt: new Date(doc.updatedAt).getTime(),
});

export const toReservation = (doc) => ({
  id: doc._id,
  name: doc.name,
  phone: doc.phone,
  date: doc.date,
  timeSlot: doc.timeSlot,
  partySize: doc.partySize,
  tableId: doc.table?.tableNumber || '—',
  tableSeats: doc.table?.seats,
  status: doc.status,
  customerEmail: doc.user?.email,
  createdAt: new Date(doc.createdAt).getTime(),
});

export const toTable = (doc) => ({ id: doc._id, tableNumber: doc.tableNumber, seats: doc.seats, area: doc.area });

export const authApi = {
  login: (email, password) => api.post('/api/auth/login', { email, password }),
  register: ({ name, email, password, role }) => api.post('/api/auth/register', { name, email, password, role }),
  me: (token) => api.get('/api/auth/me', { token }),
};

export const menuApi = {
  list: async (params = {}) => {
    const query = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
    const docs = await api.get(`/api/menu${query ? `?${query}` : ''}`);
    return docs.map(toMenuItem);
  },
  create: (item) => api.post('/api/menu', item).then(toMenuItem),
  update: (id, changes) => api.put(`/api/menu/${id}`, changes).then(toMenuItem),
  remove: (id) => api.delete(`/api/menu/${id}`),
};

export const tableApi = {
  list: async () => (await api.get('/api/tables')).map(toTable),
};

export const promoApi = {
  validate: (code) => api.post('/api/promo/validate', { code }), // → { code, discountPercent }
};

export const orderApi = {
  // The app sends only ids, quantities and notes. The server works out prices and the total.
  place: ({ items, type, tableNumber, pickupTime, promoCode }) =>
    api
      .post('/api/orders', {
        items: items.map((line) => ({ menuItem: line.id, quantity: line.quantity, note: line.note })),
        type,
        tableNumber,
        pickupTime,
        promoCode: promoCode || undefined,
      })
      .then(toOrder),
  my: async () => (await api.get('/api/orders/my')).map(toOrder),
  all: async () => (await api.get('/api/orders')).map(toOrder),
  setStatus: (id, status) => api.patch(`/api/orders/${id}/status`, { status }).then(toOrder),
};

export const reservationApi = {
  availability: (date, partySize) => api.get(`/api/reservations/availability?date=${date}&partySize=${partySize}`),
  create: (body) => api.post('/api/reservations', body).then(toReservation),
  my: async () => (await api.get('/api/reservations/my')).map(toReservation),
  all: async () => (await api.get('/api/reservations')).map(toReservation),
  respond: (id, status) => api.patch(`/api/reservations/${id}`, { status }).then(toReservation),
  cancel: (id) => api.patch(`/api/reservations/${id}/cancel`).then(toReservation),
};

// Quiz 4: JazzCash / Safepay sandbox. The app sends only the wallet number and CNIC digits;
// the server reads the amount from the saved order and signs the request.
export const paymentApi = {
  status: () => api.get('/api/payments/status'),
  payJazzCash: (orderId, { mobileNumber, cnicLast6 }) =>
    api.post(`/api/payments/jazzcash/${orderId}`, { mobileNumber, cnicLast6 }),
  // Safepay: the server creates the checkout and returns { checkoutUrl } to open in the browser.
  startSafepay: (orderId) => api.post(`/api/payments/safepay/${orderId}`, {}),
  // Braintree: the server returns a one-time { checkoutUrl } with the card form.
  startBraintree: (orderId) => api.post(`/api/payments/braintree/${orderId}`, {}),
};
