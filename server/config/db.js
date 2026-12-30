const mongoose = require('mongoose');

// Connects to MongoDB using MONGO_URI from .env.
// Prints "MongoDB connected" on success; on failure prints the error and stops the server.
async function connectDB() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.error('MONGO_URI is missing. Copy .env.example to .env and set it.');
    process.exit(1);
  }
  try {
    const conn = await mongoose.connect(uri);
    console.log(`MongoDB connected (${conn.connection.host}/${conn.connection.name})`);
    return conn;
  } catch (error) {
    console.error('MongoDB connection failed:', error.message);
    process.exit(1);
  }
}

module.exports = connectDB;
