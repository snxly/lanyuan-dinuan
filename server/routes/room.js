const express = require('express');
const roomModel = require('../models/room');

const router = express.Router();

router.get('/validate', async (req, res) => {
  try {
    const { community_id, building, unit, room } = req.query;
    if (!community_id || !building || !unit || !room) {
      return res.status(400).json({ error: 'Missing required query params: community_id, building, unit, room' });
    }

    const result = await roomModel.validate({
      communityId: parseInt(community_id),
      building,
      unit,
      room,
    });

    res.json(result);
  } catch (err) {
    console.error('Room validate error:', err);
    res.status(500).json({ error: 'Validation failed' });
  }
});

module.exports = router;
