const express = require('express');
const router = express.Router();
const User = require('../models/User');
const auth = require('../middleware/auth');

router.put('/profile', auth, async (req, res) => {
  const { name, nickname, bio, city, country, privacy } = req.body;

  try {
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({ message: req.t('user_not_found') });
    }

    // Güncellenebilir alanlar
    if (name) user.name = name;
    if (nickname) user.nickname = nickname;
    if (bio) user.bio = bio;
    if (city) user.city = city;
    if (country) user.country = country;
    if (privacy) user.privacy = privacy;

    await user.save();

    res.json({ message: req.t('profile_updated') });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: req.t('server_error') });
  }
});

module.exports = router;
