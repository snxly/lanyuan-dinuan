const express = require('express');
const paymentModel = require('../models/payment');

const router = express.Router();

let latestYear = null;

async function getLatestYear() {
  if (latestYear) return latestYear;
  latestYear = await paymentModel.getLatestYear();
  return latestYear;
}

router.get('/dashboard', async (req, res) => {
  try {
    const communityId = parseInt(req.query.community_id) || 1;
    const year = parseInt(req.query.year) || await getLatestYear();
    const data = await paymentModel.getDashboard(communityId, year);
    res.json(data);
  } catch (err) {
    console.error('Dashboard error:', err);
    res.status(500).json({ error: 'Failed to fetch dashboard data' });
  }
});

router.get('/trend', async (req, res) => {
  try {
    const year = parseInt(req.query.year) || await getLatestYear();
    const days = parseInt(req.query.days) || 30;
    const data = await paymentModel.getTrend(year, days);
    res.json(data);
  } catch (err) {
    console.error('Trend error:', err);
    res.status(500).json({ error: 'Failed to fetch trend data' });
  }
});

router.get('/recent', async (req, res) => {
  try {
    const year = parseInt(req.query.year) || await getLatestYear();
    const limit = Math.min(parseInt(req.query.limit) || 20, 100);
    const data = await paymentModel.getRecent(year, limit);
    res.json(data);
  } catch (err) {
    console.error('Recent error:', err);
    res.status(500).json({ error: 'Failed to fetch recent payments' });
  }
});

module.exports = router;
