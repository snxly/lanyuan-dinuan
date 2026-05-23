const { pool } = require('../config');

const paymentDetailModel = {
  async query(sql) {
    const trimmed = sql.trim().toUpperCase();
    if (!trimmed.startsWith('SELECT')) {
      throw new Error('Only SELECT queries are allowed');
    }

    const [rows] = await pool.query(sql);
    return rows;
  },

  getSchemaDescription() {
    return `
Table: payment_info (缴费信息, with room association)
Columns:
  - id INT PRIMARY KEY
  - room_id INT → room_info.id
  - payment_year INT (缴费年份, e.g. 2024)
  - payment_amount DECIMAL(10,2) (缴费金额)
  - payment_order_number VARCHAR(50) (银行支付单号)
  - payment_time DATETIME (支付时间)

Table: room_info (房间信息)
Columns:
  - id INT PRIMARY KEY
  - community_id INT → community.id
  - building_number VARCHAR(10) (楼栋号)
  - unit_number VARCHAR(10) (单元号)
  - room_number VARCHAR(10) (房间号)
  - floor_area DECIMAL(10,2) (建筑面积)
  - customer_name VARCHAR(100) (业主姓名)

Table: community (小区信息)
Columns:
  - id INT PRIMARY KEY
  - name VARCHAR(100) (小区名称)
  - households INT (总户数)
`;
  },
};

module.exports = paymentDetailModel;
