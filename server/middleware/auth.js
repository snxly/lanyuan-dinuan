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
