// npm run seed — empties the collections and inserts the A1 data.
require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');

const connectDB = require('./config/db');
const User = require('./models/User');
const MenuItem = require('./models/MenuItem');
const Table = require('./models/Table');
const Reservation = require('./models/Reservation');
const Order = require('./models/Order');
const { users, menuItems, tables } = require('./data/seedData');
const { toISODate, addDays } = require('./utils/date');
const { SERVICE_CHARGE_RATE, SALES_TAX_RATE } = require('./config/constants');

async function seed() {
  await connectDB();

  await Promise.all([
    User.deleteMany({}),
    MenuItem.deleteMany({}),
    Table.deleteMany({}),
    Reservation.deleteMany({}),
    Order.deleteMany({}),
  ]);
  console.log('Collections emptied');

  // User.create (not insertMany) so the pre('save') hook hashes every password.
  const createdUsers = [];
  for (const u of users) createdUsers.push(await User.create(u));
  const [, , hamza] = createdUsers;

  const createdMenu = await MenuItem.insertMany(menuItems);
  const createdTables = await Table.insertMany(tables);

  // Demo bookings by Hamza, dated from today so the demo always works:
  // tomorrow 20:00 is fully booked (every table), so that slot shows as disabled.
  const tomorrow = toISODate(addDays(new Date(), 1));
  const dayAfter = toISODate(addDays(new Date(), 2));
  const fullyBooked = createdTables.map((table) => ({
    user: hamza._id,
    table: table._id,
    name: 'Private dinner',
    phone: '0321-5550101',
    date: tomorrow,
    timeSlot: '20:00',
    partySize: Math.min(table.seats, 4),
    status: 'Accepted',
  }));
  const t5 = createdTables.find((t) => t.tableNumber === 'T5');
  const t2 = createdTables.find((t) => t.tableNumber === 'T2');
  await Reservation.insertMany([
    ...fullyBooked,
    { user: hamza._id, table: t5._id, name: 'Hamza Raza', phone: '0321-5550101', date: tomorrow, timeSlot: '19:00', partySize: 7, status: 'Pending' },
    { user: hamza._id, table: t2._id, name: 'Hamza Raza', phone: '0321-5550101', date: dayAfter, timeSlot: '13:00', partySize: 3, status: 'Pending' },
  ]);

  // One order already in the kitchen, so the Manager Dashboard isn't empty.
  const karahi = createdMenu.find((m) => m.name.startsWith('Chicken Karahi'));
  const margarita = createdMenu.find((m) => m.name === 'Mint Margarita');
  const lines = [
    { menuItem: karahi._id, name: karahi.name, price: karahi.price, quantity: 1, note: 'less spicy' },
    { menuItem: margarita._id, name: margarita.name, price: margarita.price, quantity: 2, note: '' },
  ];
  const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0);
  const serviceCharge = Math.round(subtotal * SERVICE_CHARGE_RATE);
  const salesTax = Math.round(subtotal * SALES_TAX_RATE);
  await Order.create({
    user: hamza._id,
    items: lines,
    subtotal,
    serviceCharge,
    salesTax,
    discount: 0,
    total: subtotal + serviceCharge + salesTax,
    type: 'Dine-in',
    tableNumber: 'T3',
    status: 'Preparing',
    statusHistory: [{ status: 'Pending' }, { status: 'Preparing' }],
  });

  console.log(`Seeded: ${createdUsers.length} users, ${createdMenu.length} menu items, ${createdTables.length} tables, ${fullyBooked.length + 2} reservations, 1 order`);
  console.log('Logins: customer@demo.pk / customer1  ·  manager@demo.pk / manager1');
}

seed()
  .catch((error) => {
    console.error('Seeding failed:', error);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
