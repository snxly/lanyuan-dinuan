const express = require('express');
const { authRequired } = require('../middleware/auth');
const feedModel = require('../models/feed');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const pageSize = Math.min(parseInt(req.query.page_size) || 20, 50);
    const feeds = await feedModel.list(page, pageSize);
    res.json(feeds);
  } catch (err) {
    console.error('Feed list error:', err);
    res.status(500).json({ error: 'Failed to fetch feeds' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const feed = await feedModel.getById(req.params.id);
    if (!feed) return res.status(404).json({ error: 'Feed not found' });
    const comments = await feedModel.getComments(req.params.id);
    res.json({ ...feed, comments });
  } catch (err) {
    console.error('Feed detail error:', err);
    res.status(500).json({ error: 'Failed to fetch feed' });
  }
});

router.post('/', authRequired, async (req, res) => {
  try {
    const { room_id, temperature_range, satisfaction_level, room_location, notes, image_url } = req.body;
    if (!room_id || !temperature_range || !satisfaction_level) {
      return res.status(400).json({ error: 'room_id, temperature_range, and satisfaction_level are required' });
    }

    const userModel = require('../models/user');
    const user = await userModel.findById(req.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const feedId = await feedModel.create({
      userId: req.userId,
      nickname: user.nickname,
      roomId: room_id,
      temperatureRange: temperature_range,
      satisfactionLevel: satisfaction_level,
      roomLocation: room_location || '',
      notes: notes || '',
      imageUrl: image_url || null,
    });

    res.status(201).json({ id: feedId });
  } catch (err) {
    console.error('Feed create error:', err);
    res.status(500).json({ error: 'Failed to publish feed' });
  }
});

router.post('/:id/like', authRequired, async (req, res) => {
  try {
    await feedModel.addLike(req.params.id, req.userId);
    res.json({ liked: true });
  } catch (err) {
    console.error('Like error:', err);
    res.status(500).json({ error: 'Like failed' });
  }
});

router.post('/:id/comment', authRequired, async (req, res) => {
  try {
    const { content, parent_id } = req.body;
    if (!content) return res.status(400).json({ error: 'content is required' });

    const commentId = await feedModel.addComment({
      feedId: req.params.id,
      userId: req.userId,
      content,
      parentId: parent_id || null,
    });

    res.status(201).json({ id: commentId });
  } catch (err) {
    console.error('Comment error:', err);
    res.status(500).json({ error: 'Comment failed' });
  }
});

module.exports = router;
