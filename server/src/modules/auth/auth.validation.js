const AppError = require('../../utils/AppError');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateLogin(req, res, next) {
  const { email, password } = req.body || {};

  if (typeof email !== 'string' || !EMAIL_REGEX.test(email)) {
    return next(new AppError('A valid email is required', 400, 'ValidationError'));
  }

  if (typeof password !== 'string' || password.length < 8) {
    return next(new AppError('Password must be at least 8 characters', 400, 'ValidationError'));
  }

  req.body.email = email.trim().toLowerCase();
  next();
}

module.exports = { validateLogin };
