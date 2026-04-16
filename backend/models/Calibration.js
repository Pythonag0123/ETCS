const mongoose = require('mongoose');

const CalibrationSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  transformFunction: {
    // We can store parameters representing the calibration mapping (e.g., eye min/max x & y, screen min/max x & y)
    type: Object,
    required: true
  }
}, { timestamps: true });

module.exports = mongoose.model('Calibration', CalibrationSchema);