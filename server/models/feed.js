const { pool } = require('../config');

const feedModel = {
  async list(page = 1, pageSize = 20) {
    const offset = (page - 1) * pageSize;
    const [rows] = await pool.query(
      `SELECT
         f.id, f.nickname, f.room_id, f.temperature_range, f.satisfaction_level,
         f.room_location, f.record_time, f.notes, f.image_url, f.user_id,
         CONCAT(r.building_number, '-', r.unit_number, '-', r.room_number) AS room_display,
         r.building_number, r.unit_number,
         (SELECT COUNT(*) FROM feedback_likes WHERE feedback_id = f.id) AS like_count,
         (SELECT COUNT(*) FROM feedback_comments WHERE feedback_id = f.id) AS comment_count
       FROM feedback f
       LEFT JOIN room_info r ON f.room_id = r.id
       ORDER BY f.record_time DESC
       LIMIT ? OFFSET ?`,
      [pageSize, offset]
    );

    return rows.map(row => ({
      ...row,
      room_number: row.room_display,
    }));
  },

  async getById(feedId) {
    const [rows] = await pool.query(
      `SELECT f.*, CONCAT(r.building_number, '-', r.unit_number, '-', r.room_number) AS room_display
       FROM feedback f
       LEFT JOIN room_info r ON f.room_id = r.id
       WHERE f.id = ?`,
      [feedId]
    );
    return rows[0] || null;
  },

  async getComments(feedId) {
    const [rows] = await pool.query(
      `SELECT c.id, c.content, c.created_at, c.parent_id,
              u.nickname, u.avatar_url
       FROM feedback_comments c
       JOIN user u ON c.user_id = u.id
       WHERE c.feedback_id = ?
       ORDER BY c.created_at ASC`,
      [feedId]
    );
    return rows;
  },

  async create({ userId, nickname, roomId, temperatureRange, satisfactionLevel, roomLocation, notes, imageUrl }) {
    const [result] = await pool.query(
      `INSERT INTO feedback (user_id, nickname, room_id, temperature_range, satisfaction_level, room_location, notes, image_url, record_time, participation_time)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
      [userId, nickname, roomId, temperatureRange, satisfactionLevel, roomLocation, notes || '', imageUrl || null]
    );
    return result.insertId;
  },

  async addLike(feedId, userId) {
    try {
      await pool.query(
        'INSERT INTO feedback_likes (feedback_id, user_id) VALUES (?, ?)',
        [feedId, userId]
      );
      return true;
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') return true;
      throw err;
    }
  },

  async removeLike(feedId, userId) {
    await pool.query(
      'DELETE FROM feedback_likes WHERE feedback_id = ? AND user_id = ?',
      [feedId, userId]
    );
    return true;
  },

  async addComment({ feedId, userId, content, parentId }) {
    const [result] = await pool.query(
      'INSERT INTO feedback_comments (feedback_id, user_id, content, parent_id) VALUES (?, ?, ?, ?)',
      [feedId, userId, content, parentId || null]
    );
    return result.insertId;
  },
};

module.exports = feedModel;
