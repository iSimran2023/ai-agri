const AppError = require('../../utils/AppError');

const authValidation = {
  validateLogin: (req, res, next) => {
    const { email, password } = req.body || {};

    if (typeof email !== 'string' || !/^\S+@\S+\.\S+$/.test(email)) {
      return next(new AppError('A valid email is required', 400, 'ValidationError'));
    }
    if (typeof password !== 'string' || password.length < 1) {
      return next(new AppError('Password is required', 400, 'ValidationError'));
    }

    req.body.email = email.trim().toLowerCase();
    next();
  },

  validateChangePassword: (req, res, next) => {
    const { currentPassword, newPassword } = req.body || {};

    if (typeof currentPassword !== 'string' || !currentPassword) {
      return next(new AppError('Current password is required', 400, 'ValidationError'));
    }
    if (typeof newPassword !== 'string' || newPassword.length < 8 || newPassword.length > 128) {
      return next(new AppError('New password must be between 8 and 128 characters', 400, 'ValidationError'));
    }

    next();
  },
};

module.exports = authValidation;
