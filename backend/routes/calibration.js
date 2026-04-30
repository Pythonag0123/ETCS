const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const Calibration = require('../models/Calibration');

// @route   GET api/calibration
// @desc    Get user's calibration profile
// @access  Private
router.get('/', auth, async (req, res) => {
  try {
    const profile = await Calibration.findOne({ user: req.user.id });
    if (!profile) {
      return res.status(404).json({ msg: 'No calibration found' });
    }
    res.json(profile);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   POST api/calibration
// @desc    Create or update user's calibration profile
// @access  Private
router.post('/', auth, async (req, res) => {
  console.log('Received POST to /calibration');
  const { transformFunction } = req.body;

  try {
    let profile = await Calibration.findOne({ user: req.user.id });

    if (profile) {
      // Update
      profile.transformFunction = transformFunction;
      await profile.save();
      return res.json(profile);
    }

    // Create
    profile = new Calibration({
      user: req.user.id,
      transformFunction
    });

    await profile.save();
    res.json(profile);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

module.exports = router;