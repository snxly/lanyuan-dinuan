# 兰园地暖小程序设计文档

**日期**: 2026-05-23
**状态**: 设计中

## 概述

一个微信小程序，用于展示小区地暖缴费数据，并在供暖开通后提供温度分享社区。服务四个小区（东方兰园、格调壹品、天虹菁英汇、金泰悦城）。

## 核心功能

1. **缴费看板**（公开）— 仪表盘指标、每日趋势图、最新缴费明细
2. **温度社区**（需微信登录）— 朋友圈式信息流，用户可发布温度动态
3. **AI 查询**（需微信登录）— 自然语言查询缴费和房间数据，流式返回
4. **我的** — 微信登录、个人动态管理

## 技术架构

```
微信小程序 (原生) ──HTTPS──► Express 后端 ──► MySQL
                              │
                              ├── JWT 鉴权
                              ├── RESTful API
                              └── 微信登录 (openid)
```

### 技术选型

- **前端**: 微信小程序原生框架
- **后端**: Express + Node.js
- **数据库**: MySQL（复用现有库）
- **鉴权**: 微信 wx.login → Express 换取 openid → 签发 JWT

## 数据库

### 核心表（零改动复用）

| 表名 | 用途 | 行数 |
|------|------|------|
| `community` | 小区信息（名称、总户数） | 4 |
| `room_info` | 房间信息（楼栋/单元/房号/面积/业主名） | 1516 |
| `simple_payment` | 银行原始缴费记录（无房间关联） | 673万 |
| `payment_info` | 含房间关联的缴费记录 | 1924 |
| `user` | 微信用户（openid/昵称/头像） | 11 |
| `feedback` | 温度反馈（温度范围/满意度/位置/图片） | 211 |
| `feedback_comments` | 评论（支持嵌套回复） | 7 |
| `feedback_likes` | 点赞 | 3 |

### 数据源选择

- **缴费看板** → `simple_payment`（不需要房间信息，只需统计）
- **AI 查询** → `payment_info`（需要按楼栋/单元/房间关联查询）
- **温度社区** → `feedback` + `feedback_comments` + `feedback_likes`

### 注意

- `user` 与 `room_info` 无外键关联，是有意设计：看数据无需绑定房号，发动态时才填写房间信息
- `feedback.room_id` 关联 `room_info`，足以支持动态中的房间归属
- `agent_logs` 表忽略，AI 查询功能将自行实现

## API 设计

### 缴费看板（公开，无需认证）

```
GET /api/payment/dashboard?community_id=1
  → { total_households, paid_count, paid_percentage, today_new_count, total_amount }

GET /api/payment/trend?community_id=1&days=30
  → [{ date, count, amount }]

GET /api/payment/recent?community_id=1&limit=20
  → [{ pay_time, pay_amount, pay_no }]
```

### 温度社区

```
GET  /api/feed?page=1&page_size=20          # 信息流（公开，列表不显示完整房号）
GET  /api/feed/:id                           # 单条详情 + 评论

POST /api/feed                               # 发布动态（需登录）
     { room_id, temperature_range, satisfaction_level, room_location, notes, image }
POST /api/feed/:id/like                      # 点赞（需登录）
POST /api/feed/:id/comment                   # 评论（需登录）
     { content, parent_id? }
```

### 房间验证

```
GET /api/room/validate?community_id=1&building=3&unit=2&room=101
  → { exists: true, room_id: 123 }
```

### 微信认证

```
POST /api/auth/login
  { code } → { token, user }
```

### AI 查询

```
POST /api/ai/query
  { question: "3号楼的缴费率是多少？" }
  → SSE 流式返回
```

## 前端设计

### 页面结构（4 个 Tab）

**Tab 1 — 缴费看板**
- 顶部：小区选择器
- 仪表盘卡片：缴费占比（含进度条+开通线提示）、已缴费户数、今日新增、总金额（2×2 网格）
- 每日趋势图：柱状图，默认 30 天
- 最新缴费明细：20 条列表

**Tab 2 — 温度社区**
- 朋友圈式信息流（卡片：头像/昵称/模糊房号/标签/文字/图片）
- 点赞数 + 评论数入口
- 右下角悬浮发布按钮
- 发布表单（半屏弹窗）：
  - 选择小区 → 楼栋/单元/房号 → 调验证接口
  - 温度范围（标签选择）、满意程度、房间位置
  - 文字内容（可选）
  - 上传图片（不满/很生气时必填）

**Tab 3 — AI 查询**
- 顶部使用提示
- 对话列表（AI 回答流式渲染，打字机效果）
- 底部输入框 + 发送按钮

**Tab 4 — 我的**
- 未登录：微信登录按钮
- 已登录：头像/昵称、我的动态列表

### 设计系统

- **色彩**：暖色系，琥珀/暖灰为主调，呼应地暖主题
- **字体**：PingFang SC / Noto Sans SC
- **参考原型**：`prototype/index.html`
- 房号默认不显示完整信息（隐私保护），发动态时可选择填写

## 测试策略

- Express API 单元测试（mocha/chai）
- 小程序端采用手动测试 + 微信开发者工具调试
- 缴费数据验证：对比 `simple_payment` 和 `payment_info` 数据一致性

## 约束

- 缴费期仅十余天，小程序需在此之前上线缴费看板功能
- 温度社区在供暖正式开通后激活
