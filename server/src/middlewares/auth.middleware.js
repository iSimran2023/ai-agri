const jwt = require('jsonwebtoken');
const env = require('../config/env');
const AppError = require('../utils/AppError');

function authMiddleware(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return next(new AppError('Authentication token missing', 401, 'Unauthorized'));
  }

  try {
    const payload = jwt.verify(token, env.jwt.secret);
    req.user = { id: payload.sub, role: payload.role };
    next();
  } catch (err) {
    next(new AppError('Invalid or expired token', 401, 'Unauthorized'));
  }
}

module.exports = authMiddleware;
