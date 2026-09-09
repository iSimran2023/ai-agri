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

  me: async (userId) => {
    const user = await authRepository.findProfileById(userId);
    if (!user) throw new AppError('User not found', 404, 'NotFound');

    return {
      id: user.id,
      fullName: user.full_name,
      email: user.email,
      role: user.role,
      isActive: user.is_active,
      createdAt: user.created_at,
    };
  },

  changePassword: async (userId, currentPassword, newPassword) => {
    const user = await authRepository.findPasswordHashById(userId);
    if (!user) throw new AppError('User not found', 404, 'NotFound');

    const passwordMatches = await passwordUtil.compare(currentPassword, user.password_hash);
    if (!passwordMatches) {
      throw new AppError('Current password is incorrect', 400, 'ValidationError');
    }

    await authRepository.updatePasswordHash(userId, await passwordUtil.hash(newPassword));
  },
};

module.exports = authService;
