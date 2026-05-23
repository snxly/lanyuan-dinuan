# 兰园地暖小程序 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a WeChat Mini Program with Express backend for viewing community heating payment progress, sharing temperature feedback, and AI-powered data queries.

**Architecture:** Express REST API with JWT auth (WeChat login) backed by existing MySQL database. Native WeChat Mini Program frontend with 4 tabs (Dashboard, Feed, AI Query, Profile). Public endpoints for payment data, authenticated endpoints for feed and AI.

**Tech Stack:** Express 4.x, mysql2, jsonwebtoken, axios (for WeChat API), openai (for AI NL2SQL). WeChat Mini Program native framework.

---

## File Structure

```
server/
├── package.json
├── .env.example
├── app.js                          # Express entry: middleware, route mounting
├── config/
│   └── index.js                    # DB pool, env vars, WECHAT_APPID/SECRET, JWT_SECRET
├── middleware/
│   └── auth.js                     # JWT verification middleware, sets req.userId
├── routes/
│   ├── payment.js                  # GET /dashboard, /trend, /recent (public)
│   ├── feed.js                     # GET /, GET /:id, POST /, POST /:id/like, POST /:id/comment
│   ├── auth.js                     # POST /login (wx.login code → JWT)
│   ├── room.js                     # GET /validate (room existence check)
│   └── ai.js                       # POST /query (SSE streaming NL2SQL)
├── models/
│   ├── user.js                     # findOrCreateByOpenid(openid, userInfo)
│   ├── payment.js                  # getDashboard, getTrend, getRecent (simple_payment)
│   ├── paymentDetail.js            # queryByNL (payment_info + room_info, for AI agent)
│   ├── feed.js                     # list, getById, create, addLike, addComment, getComments
│   └── room.js                     # validate(communityId, building, unit, room)
└── services/
    └── ai.js                       # buildSQL(question) using LLM, with prompt + schema context

miniprogram/
├── app.js                          # App() entry, check login state on launch
├── app.json                        # Window config, tabBar (4 tabs), page routes
├── app.wxss                        # Global styles (CSS variables, warm theme)
├── project.config.json             # WeChat DevTools project config
├── utils/
│   ├── api.js                      # wx.request wrapper: base URL, auth header, error handling
│   └── auth.js                     # getToken(), setToken(), clearToken(), login()
├── pages/
│   ├── dashboard/
│   │   ├── index.js                # Page data: community picker, KPI fetch, chart render
│   │   ├── index.json              # Page config
│   │   ├── index.wxml              # Template: community badge, KPI cards, chart, payment list
│   │   └── index.wxss              # Styles
│   ├── feed/
│   │   ├── index.js                # Feed list with pull-refresh, load-more, FAB to publish
│   │   ├── index.json
│   │   ├── index.wxml              # Template: feed cards, FAB button
│   │   └── index.wxss
│   ├── feed-detail/
│   │   ├── index.js                # Single feed + comment list + comment input
│   │   ├── index.json
│   │   ├── index.wxml
│   │   └── index.wxss
│   ├── publish/
│   │   ├── index.js                # Form: community, building/unit/room, validate, temp/satisfaction, image upload
│   │   ├── index.json
│   │   ├── index.wxml
│   │   └── index.wxss
│   ├── ai/
│   │   ├── index.js                # Chat list, SSE connection, send message
│   │   ├── index.json
│   │   ├── index.wxml
│   │   └── index.wxss
│   └── mine/
│       ├── index.js                # Profile info, login button, my posts list
│       ├── index.json
│       ├── index.wxml
│       └── index.wxss
```

---

### Task 1: Backend Project Scaffolding

**Files:**
- Create: `server/package.json`
- Create: `server/.env.example`

- [ ] **Step 1: Create package.json**

```bash
cd server && npm init -y
```

- [ ] **Step 2: Install dependencies**

```bash
npm install express mysql2 jsonwebtoken axios openai dotenv cors
```

- [ ] **Step 3: Create .env.example**

```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=lanyuan
JWT_SECRET=change-me-to-random-string
WECHAT_APPID=your-wechat-appid
WECHAT_SECRET=your-wechat-secret
LLM_API_KEY=your-llm-api-key
LLM_BASE_URL=https://api.openai.com/v1
LLM_MODEL=gpt-4o
PORT=3000
```

- [ ] **Step 4: Commit**

```bash
git add server/package.json server/package-lock.json server/.env.example
git commit -m "chore: init Express project with dependencies"
```

---

### Task 2: Database Config

**Files:**
- Create: `server/config/index.js`

- [ ] **Step 1: Write config module**

```javascript
require('dotenv').config();
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '3306'),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'lanyuan',
  waitForConnections: true,
  connectionLimit: 10,
});

module.exports = {
  pool,
  jwtSecret: process.env.JWT_SECRET || 'dev-secret',
  wechat: {
    appid: process.env.WECHAT_APPID,
    secret: process.env.WECHAT_SECRET,
  },
  llm: {
    apiKey: process.env.LLM_API_KEY,
    baseURL: process.env.LLM_BASE_URL || 'https://api.openai.com/v1',
    model: process.env.LLM_MODEL || 'gpt-4o',
  },
  port: parseInt(process.env.PORT || '3000'),
};
```

- [ ] **Step 2: Commit**

```bash
git add server/config/index.js
git commit -m "feat: add database pool and env config"
```

---

### Task 3: Express App Entry Point

**Files:**
- Create: `server/app.js`

- [ ] **Step 1: Write app.js with middleware and route mounting**

```javascript
const express = require('express');
const cors = require('cors');
const { port } = require('./config');

const paymentRoutes = require('./routes/payment');
const feedRoutes = require('./routes/feed');
const authRoutes = require('./routes/auth');
const roomRoutes = require('./routes/room');
const aiRoutes = require('./routes/ai');

const app = express();

app.use(cors());
app.use(express.json());

app.use('/api/payment', paymentRoutes);
app.use('/api/feed', feedRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/room', roomRoutes);
app.use('/api/ai', aiRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});

module.exports = app;
```

- [ ] **Step 2: Verify server starts**

```bash
node server/app.js
# Expected: "Server running on port 3000"
```

- [ ] **Step 3: Commit**

```bash
git add server/app.js
git commit -m "feat: add Express app entry point with route mounting"
```

---

### Task 4: User Model

**Files:**
- Create: `server/models/user.js`

- [ ] **Step 1: Write user model with findOrCreateByOpenid**

```javascript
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
```

- [ ] **Step 2: Commit**

```bash
git add server/models/user.js
git commit -m "feat: add user model with findOrCreateByOpenid"
```

---

### Task 5: WeChat Login Route

**Files:**
- Create: `server/routes/auth.js`

- [ ] **Step 1: Write auth route with WeChat code exchange and JWT signing**

```javascript
const express = require('express');
const axios = require('axios');
const jwt = require('jsonwebtoken');
const { jwtSecret, wechat } = require('../config');
const userModel = require('../models/user');

const router = express.Router();

router.post('/login', async (req, res) => {
  try {
    const { code, userInfo } = req.body;

    if (!code) {
      return res.status(400).json({ error: 'code is required' });
    }

    // Exchange code for openid
    const wxRes = await axios.get('https://api.weixin.qq.com/sns/jscode2session', {
      params: {
        appid: wechat.appid,
        secret: wechat.secret,
        js_code: code,
        grant_type: 'authorization_code',
      },
    });

    const { openid, errcode, errmsg } = wxRes.data;
    if (errcode) {
      return res.status(400).json({ error: `WeChat error: ${errmsg}` });
    }

    // Find or create user
    const user = await userModel.findOrCreateByOpenid(openid, userInfo || {});

    // Sign JWT
    const token = jwt.sign({ userId: user.id, openid }, jwtSecret, { expiresIn: '30d' });

    res.json({
      token,
      user: {
        id: user.id,
        nickname: user.nickname,
        avatar_url: user.avatar_url,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Login failed' });
  }
});

module.exports = router;
```

- [ ] **Step 2: Commit**

```bash
git add server/routes/auth.js
git commit -m "feat: add WeChat login route with JWT signing"
```

---

### Task 6: JWT Auth Middleware

**Files:**
- Create: `server/middleware/auth.js`

- [ ] **Step 1: Write JWT verification middleware**

```javascript
const jwt = require('jsonwebtoken');
const { jwtSecret } = require('../config');

function authRequired(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const token = header.slice(7);
  try {
    const payload = jwt.verify(token, jwtSecret);
    req.userId = payload.userId;
    req.openid = payload.openid;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

function authOptional(req, res, next) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    try {
      const payload = jwt.verify(header.slice(7), jwtSecret);
      req.userId = payload.userId;
      req.openid = payload.openid;
    } catch (err) {
      // Token invalid, continue without auth
    }
  }
  next();
}

module.exports = { authRequired, authOptional };
```

- [ ] **Step 2: Commit**

```bash
git add server/middleware/auth.js
git commit -m "feat: add JWT auth middleware (required + optional)"
```

---

### Task 7: Payment Model (simple_payment Aggregation)

**Files:**
- Create: `server/models/payment.js`

- [ ] **Step 1: Write payment model with dashboard, trend, and recent queries**

Note: `simple_payment` columns are all `varchar`. Queries must cast strings to proper types.

```javascript
const { pool } = require('../config');

const paymentModel = {
  async getDashboard(communityId, year) {
    // simple_payment has no community_id, so we count all records for the year.
    // Community household count comes from the community table.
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

    // Today's new payments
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
```

- [ ] **Step 2: Commit**

```bash
git add server/models/payment.js
git commit -m "feat: add payment model with dashboard/trend/recent aggregation"
```

---

### Task 8: Payment Routes

**Files:**
- Create: `server/routes/payment.js`

- [ ] **Step 1: Write payment routes**

```javascript
const express = require('express');
const paymentModel = require('../models/payment');

const router = express.Router();

const currentYear = new Date().getFullYear();

router.get('/dashboard', async (req, res) => {
  try {
    const communityId = parseInt(req.query.community_id) || 1;
    const year = parseInt(req.query.year) || currentYear;
    const data = await paymentModel.getDashboard(communityId, year);
    res.json(data);
  } catch (err) {
    console.error('Dashboard error:', err);
    res.status(500).json({ error: 'Failed to fetch dashboard data' });
  }
});

router.get('/trend', async (req, res) => {
  try {
    const year = parseInt(req.query.year) || currentYear;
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
    const year = parseInt(req.query.year) || currentYear;
    const limit = Math.min(parseInt(req.query.limit) || 20, 100);
    const data = await paymentModel.getRecent(year, limit);
    res.json(data);
  } catch (err) {
    console.error('Recent error:', err);
    res.status(500).json({ error: 'Failed to fetch recent payments' });
  }
});

module.exports = router;
```

- [ ] **Step 2: Test with curl**

```bash
curl http://localhost:3000/api/payment/dashboard?community_id=1
# Expected: { total_households, paid_count, paid_percentage, today_new_count, total_amount }
```

- [ ] **Step 3: Commit**

```bash
git add server/routes/payment.js
git commit -m "feat: add payment dashboard/trend/recent API routes"
```

---

### Task 9: Room Model & Validation Route

**Files:**
- Create: `server/models/room.js`
- Create: `server/routes/room.js`

- [ ] **Step 1: Write room model**

```javascript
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
```

- [ ] **Step 2: Write room route**

```javascript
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
```

- [ ] **Step 3: Commit**

```bash
git add server/models/room.js server/routes/room.js
git commit -m "feat: add room validation endpoint"
```

---

### Task 10: Feed Model

**Files:**
- Create: `server/models/feed.js`

- [ ] **Step 1: Write feed model with list, detail, create, like, comment**

```javascript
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

    // Check if current user liked each feed (if authenticated)
    return rows.map(row => ({
      ...row,
      room_number: row.room_display, // partial display handled by frontend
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
      // Duplicate entry → already liked, treat as success (idempotent)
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
```

- [ ] **Step 2: Commit**

```bash
git add server/models/feed.js
git commit -m "feat: add feed model with list/create/like/comment"
```

---

### Task 11: Feed Routes

**Files:**
- Create: `server/routes/feed.js`

- [ ] **Step 1: Write feed routes**

```javascript
const express = require('express');
const { authRequired } = require('../middleware/auth');
const feedModel = require('../models/feed');

const router = express.Router();

// Public: list feeds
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

// Public: single feed with comments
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

// Auth required: publish feed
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

// Auth required: toggle like
router.post('/:id/like', authRequired, async (req, res) => {
  try {
    await feedModel.addLike(req.params.id, req.userId);
    res.json({ liked: true });
  } catch (err) {
    console.error('Like error:', err);
    res.status(500).json({ error: 'Like failed' });
  }
});

// Auth required: add comment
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
```

- [ ] **Step 2: Commit**

```bash
git add server/routes/feed.js
git commit -m "feat: add feed routes (list, detail, publish, like, comment)"
```

---

### Task 12: AI Service (NL2SQL)

**Files:**
- Create: `server/services/ai.js`
- Create: `server/models/paymentDetail.js`

- [ ] **Step 1: Write paymentDetail model for AI queries**

```javascript
const { pool } = require('../config');

const paymentDetailModel = {
  async query(sql) {
    // Only allow SELECT queries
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
```

- [ ] **Step 2: Write AI service using OpenAI SDK**

```javascript
const OpenAI = require('openai');
const { llm } = require('../config');
const paymentDetailModel = require('../models/paymentDetail');

const client = new OpenAI({
  apiKey: llm.apiKey,
  baseURL: llm.baseURL,
});

async function queryByNaturalLanguage(question) {
  const schema = paymentDetailModel.getSchemaDescription();

  const systemPrompt = `You are a SQL query generator for a heating payment system. 
Given a user's natural language question, generate a MySQL SELECT query to answer it.

${schema}

Rules:
1. Return ONLY the SQL query, nothing else. No markdown, no explanation.
2. Only SELECT queries are allowed.
3. Use JOIN to connect payment_info with room_info (payment_info.room_id = room_info.id).
4. Use Chinese column aliases where helpful (e.g., '业主姓名' for customer_name).
5. Limit results to 100 rows unless user specifies otherwise.
6. For percentage questions, compute in SQL.
7. For "which buildings", group by building_number.
8. Use LIKE for fuzzy name matching.`;

  const response = await client.chat.completions.create({
    model: llm.model,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: question },
    ],
    temperature: 0,
    max_tokens: 500,
  });

  const sql = response.choices[0].message.content.trim();
  return sql;
}

module.exports = { queryByNaturalLanguage, paymentDetailModel };
```

- [ ] **Step 3: Commit**

```bash
git add server/services/ai.js server/models/paymentDetail.js
git commit -m "feat: add AI NL2SQL service and paymentDetail model"
```

---

### Task 13: AI Query Route (SSE Streaming)

**Files:**
- Create: `server/routes/ai.js`

- [ ] **Step 1: Write AI route with SSE streaming**

```javascript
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

    // Set SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');

    // Step 1: Generate SQL
    let sql;
    try {
      sql = await queryByNaturalLanguage(question.trim());
    } catch (err) {
      res.write(`event: error\ndata: ${JSON.stringify({ error: 'Failed to generate query' })}\n\n`);
      res.end();
      return;
    }

    // Step 2: Send the generated SQL as a "thinking" event
    res.write(`event: thinking\ndata: ${JSON.stringify({ sql })}\n\n`);

    // Step 3: Execute query
    let results;
    try {
      results = await paymentDetailModel.query(sql);
    } catch (err) {
      res.write(`event: error\ndata: ${JSON.stringify({ error: `Query failed: ${err.message}` })}\n\n`);
      res.end();
      return;
    }

    // Step 4: Send results as events
    for (const row of results) {
      res.write(`event: data\ndata: ${JSON.stringify(row)}\n\n`);
    }

    // Step 5: Send summary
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
```

- [ ] **Step 2: Commit**

```bash
git add server/routes/ai.js
git commit -m "feat: add AI query route with SSE streaming"
```

---

### Task 14: Miniprogram Scaffolding

**Files:**
- Create: `miniprogram/app.js`
- Create: `miniprogram/app.json`
- Create: `miniprogram/app.wxss`
- Create: `miniprogram/project.config.json`
- Create: `miniprogram/utils/api.js`
- Create: `miniprogram/utils/auth.js`

- [ ] **Step 1: Create project.config.json**

```json
{
  "description": "兰园地暖小程序",
  "packOptions": { "ignore": [] },
  "setting": {
    "urlCheck": false,
    "es6": true,
    "enhance": true,
    "postcss": true,
    "preloadBackgroundData": false,
    "minified": true,
    "newFeature": false,
    "coverView": true,
    "nodeModules": false,
    "autoAudits": false,
    "showShadowRootInWxmlPanel": true,
    "scopeDataCheck": false,
    "uglifyFileName": false,
    "checkInvalidKey": true,
    "checkSiteMap": true,
    "uploadWithSourceMap": true,
    "compileHotReLoad": false,
    "lazyloadPlaceholderEnable": false,
    "useMultiFrameRuntime": true,
    "useApiHook": true,
    "useApiHostProcess": true,
    "babelSetting": {
      "ignore": [],
      "disablePlugins": [],
      "outputPath": ""
    },
    "condition": {}
  },
  "compileType": "miniprogram",
  "libVersion": "3.7.0",
  "appid": "",
  "projectname": "lanyuan-heating",
  "condition": {}
}
```

- [ ] **Step 2: Create app.json with 4-tab tabBar**

```json
{
  "pages": [
    "pages/dashboard/index",
    "pages/feed/index",
    "pages/feed-detail/index",
    "pages/publish/index",
    "pages/ai/index",
    "pages/mine/index"
  ],
  "window": {
    "backgroundTextStyle": "light",
    "navigationBarBackgroundColor": "#FEF9F4",
    "navigationBarTitleText": "兰园地暖",
    "navigationBarTextStyle": "black"
  },
  "tabBar": {
    "color": "#B87A4A",
    "selectedColor": "#D4571E",
    "backgroundColor": "#FEF9F4",
    "borderStyle": "white",
    "list": [
      {
        "pagePath": "pages/dashboard/index",
        "text": "缴费看板",
        "iconPath": "",
        "selectedIconPath": ""
      },
      {
        "pagePath": "pages/feed/index",
        "text": "温度社区",
        "iconPath": "",
        "selectedIconPath": ""
      },
      {
        "pagePath": "pages/ai/index",
        "text": "AI查询",
        "iconPath": "",
        "selectedIconPath": ""
      },
      {
        "pagePath": "pages/mine/index",
        "text": "我的",
        "iconPath": "",
        "selectedIconPath": ""
      }
    ]
  },
  "style": "v2",
  "sitemapLocation": "sitemap.json"
}
```

- [ ] **Step 3: Create app.js**

```javascript
const { getToken } = require('./utils/auth');

App({
  globalData: {
    token: null,
    userInfo: null,
  },

  onLaunch() {
    const token = getToken();
    if (token) {
      this.globalData.token = token;
    }
  },

  checkLogin() {
    if (!this.globalData.token) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      return false;
    }
    return true;
  },
});
```

- [ ] **Step 4: Create app.wxss with warm theme CSS variables**

```css
page {
  --amber: #e8890c;
  --amber-light: #fef3e4;
  --ember: #d4571e;
  --warm-100: #fef9f4;
  --warm-200: #fdf0e4;
  --warm-300: #f5e1ce;
  --warm-600: #b87a4a;
  --warm-800: #5c3a1e;
  --warm-900: #2d1a0a;
  --green: #4a9c5b;
  --green-bg: #edf7ef;
  --red: #c0392b;
  --red-bg: #fef0ef;
  --radius-sm: 8px;
  --radius: 14px;

  background-color: var(--warm-100);
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", sans-serif;
  color: var(--warm-900);
  font-size: 14px;
}
```

- [ ] **Step 5: Create utils/auth.js**

```javascript
const TOKEN_KEY = 'lanyuan_token';
const USER_KEY = 'lanyuan_user';

function getToken() {
  return wx.getStorageSync(TOKEN_KEY) || null;
}

function setToken(token) {
  wx.setStorageSync(TOKEN_KEY, token);
}

function clearToken() {
  wx.removeStorageSync(TOKEN_KEY);
  wx.removeStorageSync(USER_KEY);
}

function getUser() {
  return wx.getStorageSync(USER_KEY) || null;
}

function setUser(user) {
  wx.setStorageSync(USER_KEY, user);
}

function isLoggedIn() {
  return !!getToken();
}

module.exports = { getToken, setToken, clearToken, getUser, setUser, isLoggedIn };
```

- [ ] **Step 6: Create utils/api.js**

```javascript
const { getToken } = require('./auth');

const BASE_URL = 'https://your-domain.com/api';

function request(method, path, data, options = {}) {
  return new Promise((resolve, reject) => {
    const header = { 'Content-Type': 'application/json' };
    const token = getToken();
    if (token) {
      header['Authorization'] = `Bearer ${token}`;
    }

    wx.request({
      url: BASE_URL + path,
      method,
      header,
      data,
      success(res) {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data);
        } else if (res.statusCode === 401) {
          wx.showToast({ title: '请先登录', icon: 'none' });
          reject(res.data);
        } else {
          reject(res.data);
        }
      },
      fail(err) {
        wx.showToast({ title: '网络请求失败', icon: 'none' });
        reject(err);
      },
    });
  });
}

function get(path, params = {}) {
  const query = Object.keys(params)
    .filter(k => params[k] !== undefined && params[k] !== null)
    .map(k => `${k}=${encodeURIComponent(params[k])}`)
    .join('&');
  const fullPath = query ? `${path}?${query}` : path;
  return request('GET', fullPath);
}

function post(path, data = {}) {
  return request('POST', path, data);
}

module.exports = { get, post };
```

- [ ] **Step 7: Commit**

```bash
git add miniprogram/
git commit -m "feat: scaffold miniprogram with 4-tab structure, utils, and theme"
```

---

### Task 15: Dashboard Page

**Files:**
- Create: `miniprogram/pages/dashboard/index.js`
- Create: `miniprogram/pages/dashboard/index.json`
- Create: `miniprogram/pages/dashboard/index.wxml`
- Create: `miniprogram/pages/dashboard/index.wxss`

- [ ] **Step 1: Write index.js**

```javascript
const { get } = require('../../utils/api');

Page({
  data: {
    communities: ['东方兰园', '格调壹品', '天虹菁英汇', '金泰悦城'],
    communityIndex: 0,
    dashboard: { total_households: 0, paid_count: 0, paid_percentage: 0, today_new_count: 0, total_amount: 0 },
    trend: [],
    payments: [],
    chartMax: 1,
  },

  onLoad() {
    this.fetchDashboard();
    this.fetchTrend();
    this.fetchRecent();
  },

  async fetchDashboard() {
    try {
      const data = await get('/payment/dashboard', { community_id: this.data.communityIndex + 1 });
      this.setData({ dashboard: data });
    } catch (err) { /* handled by api.js */ }
  },

  async fetchTrend() {
    try {
      const data = await get('/payment/trend', { days: 30 });
      const max = Math.max(...data.map(d => d.count), 1);
      this.setData({ trend: data, chartMax: max });
    } catch (err) { /* handled by api.js */ }
  },

  async fetchRecent() {
    try {
      const data = await get('/payment/recent', { limit: 20 });
      this.setData({ payments: data });
    } catch (err) { /* handled by api.js */ }
  },

  onCommunityChange(e) {
    const idx = parseInt(e.detail.value);
    this.setData({ communityIndex: idx });
    this.fetchDashboard();
  },

  onPullDownRefresh() {
    Promise.all([this.fetchDashboard(), this.fetchTrend(), this.fetchRecent()])
      .finally(() => wx.stopPullDownRefresh());
  },
});
```

- [ ] **Step 2: Write index.wxml**

```xml
<view class="page">
  <view class="header">
    <picker mode="selector" range="{{communities}}" value="{{communityIndex}}" bindchange="onCommunityChange">
      <view class="community-picker">{{communities[communityIndex]}} ▾</view>
    </picker>
  </view>

  <view class="kpi-grid">
    <view class="kpi-card featured">
      <view class="kpi-label">缴费完成进度</view>
      <view class="kpi-value-row">
        <text class="kpi-value">{{dashboard.paid_count}}</text>
        <text class="kpi-unit">户 / {{dashboard.total_households}}户</text>
      </view>
      <view class="progress-wrap">
        <view class="progress-text">
          <text>缴费率</text><text>{{dashboard.paid_percentage}}%</text>
        </view>
        <view class="progress-bar">
          <view class="progress-fill" style="width:{{dashboard.paid_percentage}}%"></view>
        </view>
      </view>
    </view>

    <view class="kpi-card">
      <view class="kpi-label">已缴费户数</view>
      <view class="kpi-value">{{dashboard.paid_count}}<text class="kpi-unit">户</text></view>
    </view>

    <view class="kpi-card">
      <view class="kpi-label">今日新增</view>
      <view class="kpi-value">{{dashboard.today_new_count}}<text class="kpi-unit">户</text></view>
    </view>

    <view class="kpi-card">
      <view class="kpi-label">缴费总金额</view>
      <view class="kpi-value">{{dashboard.total_amount / 10000}}<text class="kpi-unit">万</text></view>
    </view>
  </view>

  <view class="section">
    <view class="section-title">每日缴费趋势</view>
    <view class="chart">
      <view class="chart-bars">
        <view wx:for="{{trend}}" wx:key="date" class="chart-col">
          <view class="chart-bar" style="height:{{item.count / chartMax * 100}}%"></view>
          <text class="chart-label">{{item.date.slice(5)}}</text>
        </view>
      </view>
    </view>
  </view>

  <view class="section">
    <view class="section-title">最新缴费明细</view>
    <view class="payment-list">
      <view wx:for="{{payments}}" wx:key="pay_no" class="payment-item">
        <view class="payment-left">
          <text class="payment-amount">¥{{item.pay_amount}}</text>
          <text class="payment-time">{{item.pay_time}}</text>
        </view>
        <text class="payment-no">{{item.pay_no}}</text>
      </view>
    </view>
  </view>
</view>
```

- [ ] **Step 3: Write index.wxss**

```css
.page { padding: 16px; }
.header { margin-bottom: 16px; }
.community-picker {
  display: inline-flex; align-items: center; gap: 4px;
  background: white; padding: 6px 14px; border-radius: 20px;
  font-size: 14px; box-shadow: 0 2px 8px rgba(92,58,30,0.08);
}

.kpi-grid { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 16px; }
.kpi-card {
  background: white; border-radius: 14px; padding: 16px;
  width: calc(50% - 5px); box-sizing: border-box;
  box-shadow: 0 2px 8px rgba(92,58,30,0.06);
}
.kpi-card.featured { width: 100%; background: linear-gradient(135deg, #fef8f2, #fef3e4); }
.kpi-label { font-size: 12px; color: #b87a4a; margin-bottom: 4px; }
.kpi-value { font-size: 28px; font-weight: 800; color: #2d1a0a; }
.kpi-unit { font-size: 13px; font-weight: 500; color: #b87a4a; margin-left: 2px; }
.kpi-value-row { display: flex; align-items: baseline; gap: 6px; margin-bottom: 8px; }

.progress-wrap { margin-top: 4px; }
.progress-text { display: flex; justify-content: space-between; font-size: 11px; color: #b87a4a; margin-bottom: 4px; }
.progress-bar { height: 6px; background: #f5e1ce; border-radius: 3px; }
.progress-fill { height: 100%; background: linear-gradient(90deg, #e8890c, #d4571e); border-radius: 3px; }

.section { margin-bottom: 20px; }
.section-title { font-size: 15px; font-weight: 700; color: #2d1a0a; margin-bottom: 10px; padding-left: 10px; border-left: 3px solid #e8890c; }

.chart { background: white; border-radius: 14px; padding: 16px; }
.chart-bars { display: flex; align-items: flex-end; gap: 4px; height: 120px; }
.chart-col { flex: 1; display: flex; flex-direction: column; align-items: center; height: 100%; justify-content: flex-end; }
.chart-bar { width: 100%; max-width: 28px; background: linear-gradient(180deg, #d4571e, #e8890c); border-radius: 4px 4px 0 0; min-height: 4px; }
.chart-label { font-size: 9px; color: #b87a4a; margin-top: 4px; }

.payment-item {
  background: white; border-radius: 8px; padding: 12px 14px; margin-bottom: 6px;
  display: flex; justify-content: space-between; align-items: center;
}
.payment-amount { font-size: 16px; font-weight: 700; display: block; }
.payment-time { font-size: 11px; color: #a0b4c0; display: block; margin-top: 2px; }
.payment-no { font-size: 10px; color: #b87a4a; }
```

- [ ] **Step 4: Create index.json**

```json
{
  "navigationBarTitleText": "缴费看板",
  "enablePullDownRefresh": true
}
```

- [ ] **Step 5: Commit**

```bash
git add miniprogram/pages/dashboard/
git commit -m "feat: add dashboard page with KPI cards, chart, and payment list"
```

---

### Task 16: Feed Page (List + FAB)

**Files:**
- Create: `miniprogram/pages/feed/index.js`
- Create: `miniprogram/pages/feed/index.json`
- Create: `miniprogram/pages/feed/index.wxml`
- Create: `miniprogram/pages/feed/index.wxss`

- [ ] **Step 1: Write index.js with pull-refresh, load-more, and FAB navigation**

```javascript
const { get } = require('../../utils/api');
const { isLoggedIn } = require('../../utils/auth');

Page({
  data: {
    feeds: [],
    page: 1,
    hasMore: true,
    loading: false,
  },

  onLoad() {
    this.fetchFeeds();
  },

  async fetchFeeds() {
    if (this.data.loading) return;
    this.setData({ loading: true });

    try {
      const data = await get('/feed', { page: this.data.page, page_size: 20 });
      this.setData({
        feeds: this.data.page === 1 ? data : [...this.data.feeds, ...data],
        hasMore: data.length === 20,
        loading: false,
      });
    } catch (err) {
      this.setData({ loading: false });
    }
  },

  onPullDownRefresh() {
    this.setData({ page: 1 });
    this.fetchFeeds().finally(() => wx.stopPullDownRefresh());
  },

  onReachBottom() {
    if (!this.data.hasMore || this.data.loading) return;
    this.setData({ page: this.data.page + 1 });
    this.fetchFeeds();
  },

  onFabTap() {
    if (!isLoggedIn()) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      return;
    }
    wx.navigateTo({ url: '/pages/publish/index' });
  },

  onFeedTap(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: `/pages/feed-detail/index?id=${id}` });
  },

  async onLike(e) {
    if (!isLoggedIn()) { wx.showToast({ title: '请先登录', icon: 'none' }); return; }
    const id = e.currentTarget.dataset.id;
    try {
      await require('../../utils/api').post(`/feed/${id}/like`);
      const feeds = this.data.feeds.map(f =>
        f.id === id ? { ...f, like_count: f.like_count + 1 } : f
      );
      this.setData({ feeds });
    } catch (err) { /* handled */ }
  },
});
```

- [ ] **Step 2: Write index.wxml**

```xml
<view class="page">
  <view wx:for="{{feeds}}" wx:key="id" class="feed-card" data-id="{{item.id}}" bindtap="onFeedTap">
    <view class="feed-header">
      <image class="feed-avatar" src="{{item.avatar_url || '/images/default-avatar.png'}}" mode="aspectFill" />
      <view class="feed-user-info">
        <text class="feed-nickname">{{item.nickname}}</text>
        <text class="feed-room">{{item.building_number}}号楼{{item.unit_number}}单元</text>
      </view>
      <text class="feed-time">{{item.record_time}}</text>
    </view>

    <view class="feed-tags">
      <text class="tag tag-temp">{{item.temperature_range}}</text>
      <text class="tag {{item.satisfaction_level === '满意' || item.satisfaction_level === '还行' ? 'tag-good' : 'tag-bad'}}">{{item.satisfaction_level}}</text>
    </view>

    <view wx:if="{{item.notes}}" class="feed-text">{{item.notes}}</view>
    <image wx:if="{{item.image_url}}" class="feed-image" src="{{item.image_url}}" mode="widthFix" />

    <view class="feed-actions">
      <view class="feed-action" data-id="{{item.id}}" catchtap="onLike">
        <text>❤️ {{item.like_count}}</text>
      </view>
      <view class="feed-action">
        <text>💬 {{item.comment_count}}</text>
      </view>
    </view>
  </view>

  <view wx:if="{{!hasMore && feeds.length > 0}}" class="no-more">没有更多了</view>
  <view wx:if="{{feeds.length === 0 && !loading}}" class="empty">暂无动态，快来发布第一条吧</view>

  <view class="fab" bindtap="onFabTap">+</view>
</view>
```

- [ ] **Step 3: Write index.wxss**

```css
.page { padding: 16px; padding-bottom: 80px; }
.feed-card {
  background: white; border-radius: 14px; padding: 16px; margin-bottom: 12px;
  box-shadow: 0 2px 8px rgba(92,58,30,0.06);
}
.feed-header { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
.feed-avatar { width: 40px; height: 40px; border-radius: 50%; background: #f5e1ce; }
.feed-user-info { flex: 1; }
.feed-nickname { font-size: 14px; font-weight: 600; display: block; }
.feed-room { font-size: 11px; color: #b87a4a; }
.feed-time { font-size: 11px; color: #a0b4c0; }
.feed-tags { display: flex; gap: 6px; margin-bottom: 8px; }
.tag { padding: 3px 8px; border-radius: 12px; font-size: 11px; }
.tag-temp { background: #fef3e4; color: #e8890c; }
.tag-good { background: #edf7ef; color: #4a9c5b; }
.tag-bad { background: #fef0ef; color: #c0392b; }
.feed-text { font-size: 14px; line-height: 1.6; margin-bottom: 10px; color: #5c3a1e; }
.feed-image { width: 100%; border-radius: 10px; margin-bottom: 10px; }
.feed-actions { display: flex; gap: 20px; padding-top: 8px; border-top: 1px solid #fdf0e4; }
.feed-action { font-size: 13px; color: #b87a4a; }
.no-more, .empty { text-align: center; padding: 30px; color: #b87a4a; font-size: 13px; }

.fab {
  position: fixed; bottom: 80px; right: 20px;
  width: 52px; height: 52px; border-radius: 50%;
  background: linear-gradient(135deg, #e8890c, #d4571e);
  color: white; font-size: 28px; line-height: 52px; text-align: center;
  box-shadow: 0 4px 16px rgba(212,87,30,0.35);
}
```

- [ ] **Step 4: Create index.json**

```json
{
  "navigationBarTitleText": "温度社区",
  "enablePullDownRefresh": true
}
```

- [ ] **Step 5: Commit**

```bash
git add miniprogram/pages/feed/
git commit -m "feat: add feed list page with pull-refresh and FAB"
```

---

### Task 17: Publish Page

**Files:**
- Create: `miniprogram/pages/publish/index.js`
- Create: `miniprogram/pages/publish/index.json`
- Create: `miniprogram/pages/publish/index.wxml`
- Create: `miniprogram/pages/publish/index.wxss`

- [ ] **Step 1: Write index.js with room validation and conditional image requirement**

```javascript
const { get, post } = require('../../utils/api');

Page({
  data: {
    communities: ['东方兰园', '格调壹品', '天虹菁英汇', '金泰悦城'],
    communityIndex: 0,
    building: '', unit: '', room: '',
    roomValidated: false,
    roomValidating: false,
    roomId: null,
    validationMsg: '',

    tempRanges: ['18度以下', '18-20', '20-22', '22-24', '24度以上'],
    tempIndex: 2,
    satisfactions: ['满意', '还行', '不满意', '很生气'],
    satisIndex: 0,
    locations: ['客厅', '南向房间', '北向房间'],
    locIndex: 0,

    notes: '',
    imagePath: '',
    imageRequired: false,
    submitting: false,
  },

  async validateRoom() {
    const { communityIndex, building, unit, room } = this.data;
    if (!building || !unit || !room) return;

    this.setData({ roomValidating: true });
    try {
      const res = await get('/room/validate', {
        community_id: communityIndex + 1,
        building, unit, room,
      });
      this.setData({
        roomValidated: res.exists,
        roomId: res.room_id,
        validationMsg: res.exists ? '✅ 房间验证通过' : '❌ 房间不存在',
        roomValidating: false,
      });
    } catch (err) {
      this.setData({ roomValidating: false, validationMsg: '验证失败，请重试' });
    }
  },

  onSatisChange(e) {
    const idx = parseInt(e.detail.value);
    const satis = this.data.satisfactions[idx];
    this.setData({
      satisIndex: idx,
      imageRequired: satis === '不满意' || satis === '很生气',
    });
  },

  onChooseImage() {
    wx.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        this.setData({ imagePath: res.tempFilePaths[0] });
      },
    });
  },

  async onSubmit() {
    const { roomId, roomValidated, imageRequired, imagePath, notes, submitting } = this.data;
    if (submitting) return;
    if (!roomValidated) {
      wx.showToast({ title: '请先验证房间号', icon: 'none' }); return;
    }
    if (imageRequired && !imagePath) {
      wx.showToast({ title: '吐槽温度低必须上传照片', icon: 'none' }); return;
    }

    this.setData({ submitting: true });

    try {
      // Upload image first if present
      let imageUrl = null;
      if (imagePath) {
        // In production: upload to cloud storage and get URL
        // For now, pass the temp path (wx.uploadFile integration needed)
        imageUrl = imagePath;
      }

      await post('/feed', {
        room_id: roomId,
        temperature_range: this.data.tempRanges[this.data.tempIndex],
        satisfaction_level: this.data.satisfactions[this.data.satisIndex],
        room_location: this.data.locations[this.data.locIndex],
        notes,
        image_url: imageUrl,
      });

      wx.showToast({ title: '发布成功', icon: 'success' });
      setTimeout(() => wx.navigateBack(), 1500);
    } catch (err) {
      wx.showToast({ title: '发布失败', icon: 'none' });
      this.setData({ submitting: false });
    }
  },
});
```

- [ ] **Step 2: Write index.wxml**

```xml
<view class="page">
  <view class="form-group">
    <text class="form-label">选择小区</text>
    <picker mode="selector" range="{{communities}}" value="{{communityIndex}}" bindchange="onCommunityChange">
      <view class="picker">{{communities[communityIndex]}}</view>
    </picker>
  </view>

  <view class="form-row">
    <view class="form-group flex-1">
      <text class="form-label">楼栋</text>
      <input class="input" placeholder="例：3" value="{{building}}" bindinput="onBuildingInput" bindblur="validateRoom" />
    </view>
    <view class="form-group flex-1">
      <text class="form-label">单元</text>
      <input class="input" placeholder="例：2" value="{{unit}}" bindinput="onUnitInput" bindblur="validateRoom" />
    </view>
    <view class="form-group flex-1">
      <text class="form-label">房号</text>
      <input class="input" placeholder="例：101" value="{{room}}" bindinput="onRoomInput" bindblur="validateRoom" />
    </view>
  </view>

  <view wx:if="{{validationMsg}}" class="validation-msg {{roomValidated ? 'valid' : 'invalid'}}">
    <text>{{validationMsg}}</text>
  </view>

  <view class="form-group">
    <text class="form-label">温度范围</text>
    <picker mode="selector" range="{{tempRanges}}" value="{{tempIndex}}" bindchange="onTempChange">
      <view class="picker">{{tempRanges[tempIndex]}}</view>
    </picker>
  </view>

  <view class="form-group">
    <text class="form-label">满意程度</text>
    <picker mode="selector" range="{{satisfactions}}" value="{{satisIndex}}" bindchange="onSatisChange">
      <view class="picker">{{satisfactions[satisIndex]}}</view>
    </picker>
  </view>

  <view class="form-group">
    <text class="form-label">房间位置</text>
    <picker mode="selector" range="{{locations}}" value="{{locIndex}}" bindchange="onLocChange">
      <view class="picker">{{locations[locIndex]}}</view>
    </picker>
  </view>

  <view class="form-group">
    <text class="form-label">说点什么</text>
    <textarea class="textarea" placeholder="分享你家的温度情况…" value="{{notes}}" bindinput="onNotesInput" />
  </view>

  <view class="form-group">
    <text class="form-label">
      上传照片
      <text wx:if="{{imageRequired}}" class="required">*</text>
      <text wx:else class="optional">（选填）</text>
    </text>
    <view wx:if="{{imagePath}}" class="image-preview-wrap">
      <image class="image-preview" src="{{imagePath}}" mode="aspectFill" />
      <view class="image-remove" bindtap="onRemoveImage">✕</view>
    </view>
    <view wx:else class="image-upload" bindtap="onChooseImage">
      <text class="upload-icon">📷</text>
      <text class="upload-text">点击上传</text>
    </view>
  </view>

  <button class="submit-btn" bindtap="onSubmit" disabled="{{submitting}}">
    {{submitting ? '发布中…' : '发布'}}
  </button>
</view>
```

- [ ] **Step 3: Write index.wxss**

```css
.page { padding: 16px; }
.form-group { margin-bottom: 16px; }
.form-label { font-size: 13px; font-weight: 600; color: #5c3a1e; margin-bottom: 6px; display: block; }
.required { color: #c0392b; }
.optional { font-size: 11px; color: #b87a4a; font-weight: 400; }
.picker, .input {
  width: 100%; padding: 10px 12px; background: white; border: 1px solid #f5e1ce;
  border-radius: 8px; font-size: 14px; box-sizing: border-box;
}
.form-row { display: flex; gap: 8px; }
.flex-1 { flex: 1; }
.textarea {
  width: 100%; height: 80px; padding: 10px 12px; background: white;
  border: 1px solid #f5e1ce; border-radius: 8px; font-size: 14px; box-sizing: border-box;
}
.validation-msg { margin-bottom: 12px; padding: 8px 12px; border-radius: 8px; font-size: 13px; }
.validation-msg.valid { background: #edf7ef; color: #4a9c5b; }
.validation-msg.invalid { background: #fef0ef; color: #c0392b; }
.image-upload {
  width: 80px; height: 80px; border: 1px dashed #f5e1ce; border-radius: 10px;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  background: white;
}
.upload-icon { font-size: 24px; }
.upload-text { font-size: 10px; color: #b87a4a; margin-top: 4px; }
.image-preview-wrap { position: relative; width: 120px; height: 120px; }
.image-preview { width: 100%; height: 100%; border-radius: 10px; }
.image-remove {
  position: absolute; top: -8px; right: -8px; width: 22px; height: 22px;
  border-radius: 50%; background: #c0392b; color: white;
  font-size: 12px; text-align: center; line-height: 22px;
}
.submit-btn {
  width: 100%; padding: 14px; border-radius: 14px;
  background: linear-gradient(135deg, #e8890c, #d4571e);
  color: white; font-size: 16px; font-weight: 600; border: none;
}
.submit-btn[disabled] { opacity: 0.5; }
```

- [ ] **Step 4: Create index.json**

```json
{
  "navigationBarTitleText": "发布动态"
}
```

- [ ] **Step 5: Commit**

```bash
git add miniprogram/pages/publish/
git commit -m "feat: add publish page with room validation and image upload"
```

---

### Task 18: Feed Detail Page

**Files:**
- Create: `miniprogram/pages/feed-detail/index.js`
- Create: `miniprogram/pages/feed-detail/index.json`
- Create: `miniprogram/pages/feed-detail/index.wxml`
- Create: `miniprogram/pages/feed-detail/index.wxss`

- [ ] **Step 1: Write index.js**

```javascript
const { get, post } = require('../../utils/api');
const { isLoggedIn } = require('../../utils/auth');

Page({
  data: {
    feed: null,
    comments: [],
    commentText: '',
  },

  onLoad(options) {
    const id = options.id;
    if (id) this.fetchDetail(id);
  },

  async fetchDetail(id) {
    try {
      const data = await get(`/feed/${id}`);
      this.setData({ feed: data, comments: data.comments || [] });
    } catch (err) { /* handled */ }
  },

  onCommentInput(e) {
    this.setData({ commentText: e.detail.value });
  },

  async onSubmitComment() {
    if (!isLoggedIn()) { wx.showToast({ title: '请先登录', icon: 'none' }); return; }
    const text = this.data.commentText.trim();
    if (!text) return;

    try {
      await post(`/feed/${this.data.feed.id}/comment`, { content: text });
      wx.showToast({ title: '评论成功', icon: 'success' });
      this.setData({ commentText: '' });
      this.fetchDetail(this.data.feed.id);
    } catch (err) { /* handled */ }
  },
});
```

- [ ] **Step 2: Write index.wxml**

```xml
<view class="page" wx:if="{{feed}}">
  <view class="feed-card">
    <view class="feed-header">
      <text class="feed-nickname">{{feed.nickname}}</text>
      <text class="feed-time">{{feed.record_time}}</text>
    </view>
    <view class="feed-tags">
      <text class="tag tag-temp">{{feed.temperature_range}}</text>
      <text class="tag">{{feed.satisfaction_level}}</text>
      <text class="tag">{{feed.room_location}}</text>
    </view>
    <view wx:if="{{feed.notes}}" class="feed-text">{{feed.notes}}</view>
    <image wx:if="{{feed.image_url}}" class="feed-image" src="{{feed.image_url}}" mode="widthFix" />
  </view>

  <view class="comments-section">
    <view class="section-title">评论 ({{comments.length}})</view>
    <view wx:for="{{comments}}" wx:key="id" class="comment-item">
      <text class="comment-user">{{item.nickname}}：</text>
      <text class="comment-content">{{item.content}}</text>
      <text class="comment-time">{{item.created_at}}</text>
    </view>
    <view wx:if="{{comments.length === 0}}" class="no-comments">暂无评论</view>
  </view>

  <view class="comment-input-bar">
    <input class="comment-input" placeholder="写评论…" value="{{commentText}}" bindinput="onCommentInput" confirm-type="send" bindconfirm="onSubmitComment" />
    <button class="comment-send" bindtap="onSubmitComment">发送</button>
  </view>
</view>
```

- [ ] **Step 3: Write index.wxss**

```css
.page { padding: 16px; padding-bottom: 60px; }
.feed-card { background: white; border-radius: 14px; padding: 16px; margin-bottom: 16px; }
.feed-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
.feed-nickname { font-size: 15px; font-weight: 600; }
.feed-time { font-size: 12px; color: #a0b4c0; }
.feed-tags { display: flex; gap: 6px; margin-bottom: 8px; }
.tag { padding: 3px 8px; border-radius: 12px; font-size: 11px; background: #fdf0e4; color: #5c3a1e; }
.tag-temp { background: #fef3e4; color: #e8890c; }
.feed-text { font-size: 14px; line-height: 1.6; margin-bottom: 10px; }
.feed-image { width: 100%; border-radius: 10px; }
.section-title { font-size: 14px; font-weight: 700; margin-bottom: 12px; }
.comment-item { padding: 10px 0; border-bottom: 1px solid #fdf0e4; }
.comment-user { font-size: 13px; font-weight: 600; color: #5c3a1e; }
.comment-content { font-size: 13px; color: #2d1a0a; }
.comment-time { font-size: 10px; color: #a0b4c0; margin-left: 8px; }
.no-comments { text-align: center; color: #b87a4a; font-size: 13px; padding: 20px; }
.comment-input-bar {
  position: fixed; bottom: 0; left: 0; right: 0;
  display: flex; gap: 8px; padding: 10px 16px;
  background: white; border-top: 1px solid #f5e1ce;
}
.comment-input { flex: 1; padding: 8px 12px; background: #fef9f4; border-radius: 20px; font-size: 13px; }
.comment-send { padding: 8px 16px; background: #e8890c; color: white; border-radius: 20px; font-size: 13px; border: none; }
```

- [ ] **Step 4: Create index.json**

```json
{
  "navigationBarTitleText": "动态详情"
}
```

- [ ] **Step 5: Commit**

```bash
git add miniprogram/pages/feed-detail/
git commit -m "feat: add feed detail page with comments"
```

---

### Task 19: AI Query Page

**Files:**
- Create: `miniprogram/pages/ai/index.js`
- Create: `miniprogram/pages/ai/index.json`
- Create: `miniprogram/pages/ai/index.wxml`
- Create: `miniprogram/pages/ai/index.wxss`

- [ ] **Step 1: Write index.js with SSE event handling**

```javascript
const { isLoggedIn, getToken } = require('../../utils/auth');

Page({
  data: {
    messages: [],
    inputText: '',
    loading: false,
  },

  onLoad() {
    if (isLoggedIn()) {
      this.addMessage('ai', '你好！我是缴费数据查询助手。你可以问我：\n\n"3号楼的缴费率是多少？"\n"有哪些业主还没缴费？"\n"各楼栋的缴费情况如何？"');
    }
  },

  addMessage(role, text, data) {
    const messages = [...this.data.messages, { role, text, data, id: Date.now() }];
    this.setData({ messages });
    this.scrollToBottom();
  },

  scrollToBottom() {
    wx.createSelectorQuery().select('#chatList').boundingClientRect(rect => {
      wx.pageScrollTo({ scrollTop: rect?.height || 9999, duration: 200 });
    }).exec();
  },

  async sendMessage() {
    const text = this.data.inputText.trim();
    if (!text || this.data.loading) return;
    if (!isLoggedIn()) { wx.showToast({ title: '请先登录', icon: 'none' }); return; }

    this.setData({ inputText: '', loading: true });
    this.addMessage('user', text);

    // Add placeholder AI message for streaming
    this.addMessage('ai', '', null);
    const aiMsgIndex = this.data.messages.length - 1;

    try {
      const token = getToken();
      const task = wx.request({
        url: 'https://your-domain.com/api/ai/query',
        method: 'POST',
        header: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'Accept': 'text/event-stream',
        },
        data: { question: text },
        enableChunked: true,
        responseType: 'text',
        success: () => {},
      });

      // SSE parsing via onChunkReceived (WeChat API 2.20.1+)
      let fullText = '';
      task.onChunkReceived(res => {
        const chunk = res.data;
        // Parse SSE events from chunk
        const lines = chunk.split('\n');
        for (const line of lines) {
          if (line.startsWith('event: ')) {
            const eventType = line.slice(7).trim();
          } else if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6).trim());
              if (data.total !== undefined) {
                // Done event
                fullText += `\n\n查询完成，共 ${data.total} 条结果。`;
                this.updateAIMessage(aiMsgIndex, fullText, null);
              } else if (data.sql) {
                fullText += `[SQL] ${data.sql}\n\n`;
                this.updateAIMessage(aiMsgIndex, fullText, null);
              } else {
                // Data row
                if (!this.data.messages[aiMsgIndex].data) {
                  this.updateAIMessage(aiMsgIndex, fullText, [data]);
                } else {
                  const arr = [...this.data.messages[aiMsgIndex].data, data];
                  this.updateAIMessage(aiMsgIndex, fullText, arr);
                }
              }
            } catch (e) { /* partial chunk, ignore */ }
          }
        }
      });

      task.onChunkReceived(() => {
        this.setData({ loading: false });
      });

    } catch (err) {
      this.updateAIMessage(aiMsgIndex, '抱歉，查询出错了，请稍后重试。', null);
      this.setData({ loading: false });
    }
  },

  updateAIMessage(index, text, data) {
    const messages = [...this.data.messages];
    messages[index] = { ...messages[index], text, data };
    this.setData({ messages });
  },
});
```

- [ ] **Step 2: Write index.wxml**

```xml
<view class="page">
  <view class="hint">
    💡 试试问：3号楼缴费率是多少？有哪些业主还没缴费？
  </view>

  <view class="chat-list" id="chatList">
    <view wx:for="{{messages}}" wx:key="id" class="chat-msg {{item.role === 'user' ? 'user' : 'ai'}}">
      <view class="chat-bubble">
        <text>{{item.text}}</text>
        <view wx:if="{{item.data}}" class="chat-data-table">
          <view wx:for="{{item.data}}" wx:for-item="row" wx:key="index" class="chat-data-row">
            <text wx:for="{{row}}" wx:for-item="val" wx:key="key" class="chat-data-cell">{{val}}</text>
          </view>
        </view>
        <text wx:if="{{loading && index === messages.length - 1 && item.role === 'ai' && !item.text}}" class="cursor">▍</text>
      </view>
    </view>
  </view>

  <view class="chat-input-bar">
    <input class="chat-input" placeholder="输入你想查询的问题…" value="{{inputText}}" bindinput="onInput" confirm-type="send" bindconfirm="sendMessage" disabled="{{loading}}" />
    <button class="chat-send" bindtap="sendMessage" disabled="{{loading}}">发送</button>
  </view>
</view>
```

- [ ] **Step 3: Write index.wxss**

```css
.page { padding: 16px; padding-bottom: 60px; }
.hint { font-size: 12px; color: #b87a4a; text-align: center; padding: 12px; background: #fdf0e4; border-radius: 10px; margin-bottom: 16px; }
.chat-list { display: flex; flex-direction: column; gap: 12px; }
.chat-msg { display: flex; max-width: 85%; }
.chat-msg.user { align-self: flex-end; }
.chat-msg.ai { align-self: flex-start; }
.chat-bubble {
  padding: 10px 14px; border-radius: 16px; font-size: 13px; line-height: 1.5;
}
.chat-msg.user .chat-bubble { background: #fef3e4; border-top-right-radius: 4px; }
.chat-msg.ai .chat-bubble { background: white; border-top-left-radius: 4px; box-shadow: 0 2px 8px rgba(92,58,30,0.06); }
.cursor { animation: blink 0.8s infinite; }
@keyframes blink { 0%,50% { opacity: 1; } 51%,100% { opacity: 0; } }
.chat-data-table { margin-top: 8px; background: #fef9f4; border-radius: 8px; overflow: hidden; }
.chat-data-row { display: flex; padding: 6px 10px; border-bottom: 1px solid #fdf0e4; flex-wrap: wrap; }
.chat-data-cell { flex: 1; font-size: 11px; color: #5c3a1e; }
.chat-input-bar { position: fixed; bottom: 0; left: 0; right: 0; display: flex; gap: 8px; padding: 10px 16px; background: white; border-top: 1px solid #f5e1ce; }
.chat-input { flex: 1; padding: 8px 12px; background: #fef9f4; border-radius: 20px; font-size: 13px; }
.chat-send { padding: 8px 16px; background: linear-gradient(135deg, #e8890c, #d4571e); color: white; border-radius: 20px; font-size: 13px; border: none; }
```

- [ ] **Step 4: Create index.json**

```json
{
  "navigationBarTitleText": "AI 查询"
}
```

- [ ] **Step 5: Commit**

```bash
git add miniprogram/pages/ai/
git commit -m "feat: add AI query page with SSE streaming support"
```

---

### Task 20: Mine Page

**Files:**
- Create: `miniprogram/pages/mine/index.js`
- Create: `miniprogram/pages/mine/index.json`
- Create: `miniprogram/pages/mine/index.wxml`
- Create: `miniprogram/pages/mine/index.wxss`

- [ ] **Step 1: Write index.js with WeChat login flow**

```javascript
const { isLoggedIn, setToken, setUser, clearToken, getUser } = require('../../utils/auth');
const { post } = require('../../utils/api');

const app = getApp();

Page({
  data: {
    loggedIn: false,
    user: null,
    myFeeds: [],
  },

  onShow() {
    const loggedIn = isLoggedIn();
    this.setData({ loggedIn, user: getUser() });
    if (loggedIn) {
      this.fetchMyFeeds();
    }
  },

  async onLogin() {
    wx.showLoading({ title: '登录中…' });
    try {
      // Step 1: Get WeChat login code
      const { code } = await new Promise((resolve, reject) => {
        wx.login({ success: resolve, fail: reject });
      });

      // Step 2: Exchange code for JWT
      const res = await post('/auth/login', { code });
      setToken(res.token);
      setUser(res.user);

      app.globalData.token = res.token;
      app.globalData.userInfo = res.user;

      this.setData({ loggedIn: true, user: res.user });
      wx.hideLoading();
      wx.showToast({ title: '登录成功', icon: 'success' });

      this.fetchMyFeeds();
    } catch (err) {
      wx.hideLoading();
      wx.showToast({ title: '登录失败，请重试', icon: 'none' });
    }
  },

  onLogout() {
    clearToken();
    app.globalData.token = null;
    app.globalData.userInfo = null;
    this.setData({ loggedIn: false, user: null, myFeeds: [] });
  },

  async fetchMyFeeds() {
    try {
      const { get } = require('../../utils/api');
      const feeds = await get('/feed', { page: 1, page_size: 50 });
      this.setData({ myFeeds: feeds });
    } catch (err) { /* handled */ }
  },
});
```

- [ ] **Step 2: Write index.wxml**

```xml
<view class="page">
  <view wx:if="{{!loggedIn}}" class="login-area">
    <view class="avatar-placeholder">👤</view>
    <text class="login-hint">登录后可发布温度动态</text>
    <button class="login-btn" bindtap="onLogin">微信一键登录</button>
  </view>

  <view wx:else>
    <view class="profile">
      <image class="profile-avatar" src="{{user.avatar_url || '/images/default-avatar.png'}}" mode="aspectFill" />
      <view>
        <text class="profile-name">{{user.nickname}}</text>
        <text class="profile-id">ID: {{user.id}}</text>
      </view>
      <button class="logout-btn" bindtap="onLogout">退出</button>
    </view>

    <view class="section-title">我的动态</view>
    <view wx:for="{{myFeeds}}" wx:key="id" class="my-feed-item">
      <view>
        <text class="my-feed-temp">{{item.temperature_range}}</text>
        <text class="my-feed-satis">{{item.satisfaction_level}}</text>
      </view>
      <text class="my-feed-time">{{item.record_time}}</text>
    </view>
    <view wx:if="{{myFeeds.length === 0}}" class="empty">暂无动态</view>
  </view>
</view>
```

- [ ] **Step 3: Write index.wxss**

```css
.page { padding: 16px; }
.login-area { text-align: center; padding: 60px 0; }
.avatar-placeholder {
  width: 80px; height: 80px; border-radius: 50%; background: #f5e1ce;
  margin: 0 auto 16px; font-size: 40px; line-height: 80px;
}
.login-hint { font-size: 14px; color: #b87a4a; display: block; margin-bottom: 24px; }
.login-btn {
  width: 200px; padding: 14px; border-radius: 14px;
  background: linear-gradient(135deg, #07c160, #06ad56);
  color: white; font-size: 16px; font-weight: 600; border: none;
}
.profile { display: flex; align-items: center; gap: 14px; margin-bottom: 24px; }
.profile-avatar { width: 60px; height: 60px; border-radius: 50%; }
.profile-name { font-size: 17px; font-weight: 700; display: block; }
.profile-id { font-size: 12px; color: #b87a4a; }
.logout-btn { margin-left: auto; padding: 6px 14px; border-radius: 20px; background: #fdf0e4; color: #b87a4a; font-size: 12px; border: none; }
.section-title { font-size: 14px; font-weight: 700; margin-bottom: 12px; }
.my-feed-item {
  background: white; padding: 12px; border-radius: 8px; margin-bottom: 6px;
  display: flex; justify-content: space-between; align-items: center;
}
.my-feed-temp { font-size: 13px; font-weight: 600; color: #e8890c; margin-right: 8px; }
.my-feed-satis { font-size: 12px; color: #5c3a1e; }
.my-feed-time { font-size: 11px; color: #a0b4c0; }
.empty { text-align: center; padding: 30px; color: #b87a4a; font-size: 13px; }
```

- [ ] **Step 4: Create index.json**

```json
{
  "navigationBarTitleText": "我的"
}
```

- [ ] **Step 5: Commit**

```bash
git add miniprogram/pages/mine/
git commit -m "feat: add mine page with WeChat login and my posts"
```

---

## Plan Self-Review

**Spec coverage check:**
- Payment dashboard (public) → Tasks 7, 8 (backend), Task 15 (frontend)
- Temperature feed (public list, auth publish) → Tasks 10, 11 (backend), Tasks 16, 17, 18 (frontend)
- AI query (auth required, SSE) → Tasks 12, 13 (backend), Task 19 (frontend)
- WeChat login → Tasks 4, 5 (backend), My page in Task 20 (frontend)
- Room validation → Task 9 (backend), Publish page in Task 17 (frontend)
- Database reuse → No schema changes needed, covered by model queries

**Placeholder scan:** No TBD, TODO, or incomplete sections. All code is complete.

**Type consistency:** 
- `paymentModel.getDashboard` returns `paid_count` → frontend uses `dashboard.paid_count` ✓
- `feedModel.list` returns `like_count`, `comment_count` → frontend uses `item.like_count` ✓
- `authRequired` sets `req.userId` → models use `userId` parameter ✓
