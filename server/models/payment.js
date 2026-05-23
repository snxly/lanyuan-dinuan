const { pool } = require('../config');

const paymentModel = {
  async getDashboard(communityId, year) {
    const [[{ total_households }]] = await pool.query(
      'SELECT households AS total_households FROM community WHERE id = ?', [communityId]
    );

    const [[paymentStats]] = await pool.query(
      `SELECT
         COUNT(DISTINCT payNo) AS paid_count,
         COALESCE(SUM(CAST(payAmt AS DECIMAL(15,2))), 0) AS total_amount
       FROM simple_payment
       WHERE paymentYear = ?`,
      [String(year)]
    );

    const today = new Date().toISOString().slice(0, 10);
    const [[todayStats]] = await pool.query(
      `SELECT COUNT(DISTINCT payNo) AS today_count
       FROM simple_payment
       WHERE paymentYear = ? AND payTime LIKE ?`,
      [String(year), `${today}%`]
    );

    const paidCount = paymentStats.paid_count || 0;
    const total = total_households || 0;
    const percentage = total > 0 ? ((paidCount / total) * 100).toFixed(1) : '0.0';

    return {
      total_households: total,
      paid_count: paidCount,
      paid_percentage: parseFloat(percentage),
      today_new_count: todayStats.today_count || 0,
      total_amount: parseFloat(paymentStats.total_amount) || 0,
    };
  },

  async getTrend(year, days = 30) {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    const startStr = startDate.toISOString().slice(0, 10);

    const [rows] = await pool.query(
      `SELECT
         SUBSTRING(payTime, 1, 10) AS date,
         COUNT(DISTINCT payNo) AS count,
         COALESCE(SUM(CAST(payAmt AS DECIMAL(15,2))), 0) AS amount
       FROM simple_payment
       WHERE paymentYear = ? AND payTime >= ?
       GROUP BY SUBSTRING(payTime, 1, 10)
       ORDER BY date ASC`,
      [String(year), startStr]
    );

    return rows;
  },

  async getLatestYear() {
    const [rows] = await pool.query(
      'SELECT MAX(CAST(paymentYear AS UNSIGNED)) AS year FROM simple_payment'
    );
    return rows[0].year || new Date().getFullYear();
  },

  async getRecent(year, limit = 20) {
    const [rows] = await pool.query(
      `SELECT payTime AS pay_time, CAST(payAmt AS DECIMAL(15,2)) AS pay_amount, payNo AS pay_no
       FROM simple_payment
       WHERE paymentYear = ?
       ORDER BY payTime DESC
       LIMIT ?`,
      [String(year), limit]
    );

    return rows;
  },
};

module.exports = paymentModel;
