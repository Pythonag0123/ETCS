const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const Phrase = require('../models/Phrase');

// @route   GET api/phrases
// @desc    Get all user's phrases
// @access  Private
router.get('/', auth, async (req, res) => {
  try {
    const phrases = await Phrase.find({ user: req.user.id }).sort({ date: -1 });
    res.json(phrases);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   POST api/phrases
// @desc    Add new phrase
// @access  Private
router.post('/', auth, async (req, res) => {
  const { phrase } = req.body;

  try {
    const newPhrase = new Phrase({
      phrase,
      user: req.user.id
    });

    const phraseSaved = await newPhrase.save();
    res.json(phraseSaved);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   DELETE api/phrases/:id
// @desc    Delete phrase
// @access  Private
router.delete('/:id', auth, async (req, res) => {
  try {
    let phrase = await Phrase.findById(req.params.id);

    if (!phrase) return res.status(404).json({ msg: 'Phrase not found' });

    // Make sure user owns phrase
    if (phrase.user.toString() !== req.user.id) {
      return res.status(401).json({ msg: 'Not authorized' });
    }

    await Phrase.findByIdAndDelete(req.params.id);

    res.json({ msg: 'Phrase removed' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

module.exports = router;