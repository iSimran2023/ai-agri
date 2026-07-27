const authRepository = require('./auth.repository');
const { comparePassword } = require('../../utils/password.util');
const { signToken } = require('../../utils/jwt.util');
const AppError = require('../../utils/AppError');

const ADMIN_ROLE = 'admin';

async function loginAdmin(email, password) {
  const user = await authRepository.findUserByEmail(email);

  if (!user || !user.is_active || user.role_name !== ADMIN_ROLE) {
    throw new AppError('Invalid email or password', 401, 'AuthenticationError');
  }

  const passwordMatches = await comparePassword(password, user.password_hash);
  if (!passwordMatches) {
    throw new AppError('Invalid email or password', 401, 'AuthenticationError');
  }

  const token = signToken({ sub: user.id, role: user.role_name });

  return {
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role_name },
  };
}

module.exports = { loginAdmin };
