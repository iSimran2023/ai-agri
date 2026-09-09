const pool = require('../../config/db');

const authRepository = {
  findActiveUserByEmail: async (email) => {
    const { rows } = await pool.query(
      `SELECT u.id, u.full_name, u.email, u.password_hash, u.is_active, r.name AS role
       FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE u.email = $1 AND u.deleted_at IS NULL`,
      [email]
    );
    return rows[0] || null;
  },

  findProfileById: async (id) => {
    const { rows } = await pool.query(
      `SELECT u.id, u.full_name, u.email, u.is_active, u.created_at, r.name AS role
       FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE u.id = $1 AND u.deleted_at IS NULL`,
      [id]
    );
    return rows[0] || null;
  },

  findPasswordHashById: async (id) => {
    const { rows } = await pool.query(
      `SELECT password_hash FROM users WHERE id = $1 AND deleted_at IS NULL`,
      [id]
    );
    return rows[0] || null;
  },

  updatePasswordHash: async (id, passwordHash) => {
    await pool.query(
      `UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1 AND deleted_at IS NULL`,
      [id, passwordHash]
    );
  },
};

module.exports = authRepository;
