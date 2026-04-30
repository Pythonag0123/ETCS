const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('MongoDB Connected...');

    mongoose.connection.on('disconnected', () => {
      console.warn('MongoDB disconnected — Mongoose will attempt to reconnect automatically.');
    });
    mongoose.connection.on('reconnected', () => {
      console.log('MongoDB reconnected.');
    });
    mongoose.connection.on('error', (err) => {
      console.error('MongoDB connection error:', err.message);
    });
  } catch (err) {
    console.error('MongoDB initial connection error:', err.message);
    process.exit(1);
  }
};

module.exports = connectDB;