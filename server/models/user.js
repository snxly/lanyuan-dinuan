const { pool } = require('../config');

const userModel = {
  async findOrCreateByOpenid(openid, userInfo = {}) {
    const [rows] = await pool.query('SELECT * FROM user WHERE openid = ?', [openid]);
    if (rows.length > 0) return rows[0];

    const { nickname, avatar_url, gender, country, province, city } = userInfo;
    const [result] = await pool.query(
      `INSERT INTO user (openid, nickname, avatar_url, gender, country, province, city)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [openid, nickname || '', avatar_url || '', gender || 0, country || '', province || '', city || '']
    );

    const [created] = await pool.query('SELECT * FROM user WHERE id = ?', [result.insertId]);
    return created[0];
  },

  async findById(id) {
    const [rows] = await pool.query('SELECT id, openid, nickname, avatar_url, gender, created_at FROM user WHERE id = ?', [id]);
    return rows[0] || null;
  },
};

module.exports = userModel;
