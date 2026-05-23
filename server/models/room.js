const { pool } = require('../config');

const roomModel = {
  async validate({ communityId, building, unit, room }) {
    const [rows] = await pool.query(
      `SELECT id, community_id, building_number, unit_number, room_number
       FROM room_info
       WHERE community_id = ? AND building_number = ? AND unit_number = ? AND room_number = ?`,
      [communityId, building, unit, room]
    );

    if (rows.length === 0) {
      return { exists: false, room_id: null };
    }

    return { exists: true, room_id: rows[0].id, room: rows[0] };
  },
};

module.exports = roomModel;
