const pool = require('../../config/db');

async function findUserByEmail(email) {
  const { rows } = await pool.query(
    `SELECT u.id, u.name, u.email, u.password_hash, u.is_active,
            r.name AS role_name
     FROM users u
     JOIN roles r ON r.id = u.role_id
     WHERE u.email = $1 AND u.deleted_at IS NULL`,
    [email]
  );
  return rows[0] || null;
}

module.exports = { findUserByEmail };
