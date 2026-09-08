const jwt = require('jsonwebtoken');
const env = require('../../config/env');
const AppError = require('../../utils/AppError');
const passwordUtil = require('../../utils/password.util');
const authRepository = require('./auth.repository');

const authService = {
  login: async (email, password) => {
    const user = await authRepository.findActiveUserByEmail(email);

    if (!user || !user.is_active) {
      throw new AppError('Invalid email or password', 401, 'InvalidCredentials');
    }

    const passwordMatches = await passwordUtil.compare(password, user.password_hash);
    if (!passwordMatches) {
      throw new AppError('Invalid email or password', 401, 'InvalidCredentials');
    }

    const token = jwt.sign(
      { sub: user.id, role: user.role },
      env.jwt.secret,
      { expiresIn: env.jwt.expiresIn }
    );

    return {
      token,
      user: {
        id: user.id,
        fullName: user.full_name,
        email: user.email,
        role: user.role,
      },
    };
  },
};

module.exports = authService;
