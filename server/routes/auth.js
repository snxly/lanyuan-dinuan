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

    const user = await userModel.findOrCreateByOpenid(openid, userInfo || {});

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
