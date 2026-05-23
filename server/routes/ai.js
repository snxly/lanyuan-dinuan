const express = require('express');
const { authRequired } = require('../middleware/auth');
const { queryByNaturalLanguage, paymentDetailModel } = require('../services/ai');

const router = express.Router();

router.post('/query', authRequired, async (req, res) => {
  try {
    const { question } = req.body;
    if (!question || !question.trim()) {
      return res.status(400).json({ error: 'question is required' });
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');

    let sql;
    try {
      sql = await queryByNaturalLanguage(question.trim());
    } catch (err) {
      res.write(`event: error\ndata: ${JSON.stringify({ error: 'Failed to generate query' })}\n\n`);
      res.end();
      return;
    }

    res.write(`event: thinking\ndata: ${JSON.stringify({ sql })}\n\n`);

    let results;
    try {
      results = await paymentDetailModel.query(sql);
    } catch (err) {
      res.write(`event: error\ndata: ${JSON.stringify({ error: `Query failed: ${err.message}` })}\n\n`);
      res.end();
      return;
    }

    for (const row of results) {
      res.write(`event: data\ndata: ${JSON.stringify(row)}\n\n`);
    }

    res.write(`event: done\ndata: ${JSON.stringify({ total: results.length, sql })}\n\n`);
    res.end();
  } catch (err) {
    console.error('AI query error:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'AI query failed' });
    } else {
      res.write(`event: error\ndata: ${JSON.stringify({ error: 'Internal error' })}\n\n`);
      res.end();
    }
  }
});

module.exports = router;
