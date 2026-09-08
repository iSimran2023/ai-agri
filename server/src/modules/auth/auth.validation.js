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
};

module.exports = authValidation;
