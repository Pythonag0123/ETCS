const mongoose = require('mongoose');

const connectDB = async (retryCount = 5) => {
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
    console.error(`MongoDB initial connection error: ${err.message}`);
    
    if (retryCount > 0) {
      console.log(`Retrying connection in 5 seconds... (${retryCount} retries left)`);
      await new Promise(resolve => setTimeout(resolve, 5000));
      return connectDB(retryCount - 1);
    } else {
      console.error('All MongoDB connection retries failed. Exiting...');
      process.exit(1);
    }
  }
};

module.exports = connectDB;