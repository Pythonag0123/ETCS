const mongoose = require('mongoose');

const PhraseSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  phrase: {
    type: String,
    required: true
  }
}, { timestamps: true });

module.exports = mongoose.model('Phrase', PhraseSchema);