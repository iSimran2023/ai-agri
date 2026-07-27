const { verifyToken } = require('../utils/jwt.util');
const AppError = require('../utils/AppError');

function authMiddleware(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return next(new AppError('Missing or malformed authorization header', 401, 'AuthenticationError'));
  }

  try {
    const payload = verifyToken(token);
    req.user = { id: payload.sub, role: payload.role };
    next();
  } catch (err) {
    next(new AppError('Invalid or expired token', 401, 'AuthenticationError'));
  }
}

module.exports = authMiddleware;
