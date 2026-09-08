const pool = require("../../config/db");

const safeSelect = `
  SELECT u.id, u.full_name, u.email, u.is_active, u.created_at, u.updated_at,
         r.id AS role_id, r.name AS role
  FROM users u
  JOIN roles r ON r.id = u.role_id
`;

const usersRepository = {
  list: async ({ search, role, status, page, limit }) => {
    const conditions = ["u.deleted_at IS NULL"];
    const params = [];
    if (search) {
      params.push(`%${search}%`);
      conditions.push(
        `(u.full_name ILIKE $${params.length} OR u.email ILIKE $${params.length})`,
      );
    }
    if (role) {
      params.push(role);
      conditions.push(`r.name = $${params.length}`);
    }
    if (status === "active" || status === "inactive") {
      params.push(status === "active");
      conditions.push(`u.is_active = $${params.length}`);
    }
    const whereClause = `WHERE ${conditions.join(" AND ")}`;
    const offset = (page - 1) * limit;
    const { rows } = await pool.query(
      `${safeSelect} ${whereClause} ORDER BY u.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset],
    );
    const { rows: countRows } = await pool.query(
      `SELECT COUNT(*)::int AS total FROM users u JOIN roles r ON r.id = u.role_id ${whereClause}`,
      params,
    );
    return { items: rows, total: countRows[0].total };
  },

  findById: async (id) => {
    const { rows } = await pool.query(
      `${safeSelect} WHERE u.id = $1 AND u.deleted_at IS NULL`,
      [id],
    );
    return rows[0] || null;
  },

  create: async ({ fullName, email, role, passwordHash, isActive }) => {
    const { rows } = await pool.query(
      `INSERT INTO users (role_id, full_name, email, password_hash, is_active, updated_at)
       SELECT r.id, $1, $2, $3, $4, now() FROM roles r WHERE r.name = $5
       RETURNING id, full_name, email, is_active, created_at, updated_at,
         (SELECT name FROM roles WHERE id = users.role_id) AS role`,
      [fullName, email, passwordHash, isActive, role],
    );
    return rows[0] || null;
  },

  update: async (id, { fullName, email, role, isActive, passwordHash }) => {
    const fields = [];
    const values = [id];
    const add = (expression, value) => {
      values.push(value);
      fields.push(`${expression} = $${values.length}`);
    };
    if (fullName !== undefined) add("full_name", fullName);
    if (email !== undefined) add("email", email);
    if (role !== undefined) {
      values.push(role);
      fields.push(
        `role_id = (SELECT id FROM roles WHERE name = $${values.length})`,
      );
    }
    if (isActive !== undefined) add("is_active", isActive);
    if (passwordHash !== undefined) add("password_hash", passwordHash);
    if (!fields.length) return usersRepository.findById(id);
    const { rows } = await pool.query(
      `UPDATE users SET ${fields.join(", ")}, updated_at = now() WHERE id = $1 AND deleted_at IS NULL RETURNING id, full_name, email, is_active, created_at, updated_at, (SELECT name FROM roles WHERE id = users.role_id) AS role`,
      values,
    );
    return rows[0] || null;
  },

  softDelete: async (id) => {
    const { rows } = await pool.query(
      "UPDATE users SET deleted_at = now(), updated_at = now() WHERE id = $1 AND deleted_at IS NULL RETURNING id",
      [id],
    );
    return rows[0] || null;
  },
};

module.exports = usersRepository;
