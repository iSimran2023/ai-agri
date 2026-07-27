const AppError = require('../utils/AppError');

function requireRole(...allowedRoles) {
  return function roleMiddleware(req, res, next) {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return next(new AppError('You do not have permission to perform this action', 403, 'AuthorizationError'));
    }
    next();
  };
}

module.exports = requireRole;
