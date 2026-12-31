const os = require('os');
require('dotenv').config({ quiet: true });
const express = require('express');
const cors = require('cors');

const connectDB = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const menuRoutes = require('./routes/menuRoutes');
const orderRoutes = require('./routes/orderRoutes');
const reservationRoutes = require('./routes/reservationRoutes');
const { tableRouter, promoRouter } = require('./routes/tableRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.use(cors()); // lets the Expo app (and Expo web) call the API
app.use(express.json({ limit: '100kb' })); // must come before the routes, or req.body is undefined
app.use(express.urlencoded({ extended: false, limit: '20kb' })); // Safepay posts its result as a form

// Short request log: "GET /api/menu 200 12ms"
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms`));
  next();
});

app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok', time: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/menu', menuRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/reservations', reservationRoutes);
app.use('/api/tables', tableRouter);
app.use('/api/promo', promoRouter);
app.use('/api/payments', paymentRoutes);

app.use(notFound); // any other URL -> 404 "Route not found"
app.use(errorHandler); // anything thrown -> JSON 500

// Prints the laptop's Wi-Fi/LAN addresses, so you know what to put in BASE_URL.
function lanAddresses() {
  return Object.values(os.networkInterfaces())
    .flat()
    .filter((iface) => iface && iface.family === 'IPv4' && !iface.internal)
    .map((iface) => iface.address);
}

const PORT = Number(process.env.PORT) || 5000;

async function start() {
  if (!process.env.JWT_SECRET) {
    console.error('JWT_SECRET is missing. Copy .env.example to .env and set it.');
    process.exit(1);
  }
  await connectDB();
  // 0.0.0.0 = listen on every network card, so a phone on the same Wi-Fi can connect.
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
    lanAddresses().forEach((ip) => console.log(`  Phone / Expo Go: http://${ip}:${PORT}`));
    console.log(`  Android emulator: http://10.0.2.2:${PORT}`);
  });
}

if (require.main === module) start();

module.exports = app;
