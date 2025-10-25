const express = require('express');
const router = express.Router();
const Message = require('../models/Message');
const auth = require('../utils/authMiddleware');

// get recent messages (optionally by room)
router.get('/', auth, async (req, res) => {
  const { room, limit = 50 } = req.query;
  const query = {};
  if (room) query.room = room;
  try {
    const messages = await Message.find(query)
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .populate('from', 'username displayName');
    res.json(messages.reverse());
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
