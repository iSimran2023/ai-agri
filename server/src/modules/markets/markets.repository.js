const pool = require('../../config/db');

const marketsRepository = {
  create: async ({ name, state, district, latitude, longitude }) => {
    const { rows } = await pool.query(
      `INSERT INTO markets (name, state, district, latitude, longitude, updated_at)
       VALUES ($1, $2, $3, $4, $5, now())
       RETURNING *`,
      [name, state, district || null, latitude ?? null, longitude ?? null]
    );
    return rows[0];
  },

  findById: async (id) => {
    const { rows } = await pool.query(
      `SELECT * FROM markets WHERE id = $1 AND deleted_at IS NULL`,
      [id]
    );
    return rows[0] || null;
  },

  update: async (id, fields) => {
    const columns = Object.keys(fields);
    if (columns.length === 0) return marketsRepository.findById(id);

    const setClause = columns.map((col, i) => `${col} = $${i + 2}`).join(', ');
    const values = columns.map((col) => fields[col]);

    const { rows } = await pool.query(
      `UPDATE markets SET ${setClause}, updated_at = now()
       WHERE id = $1 AND deleted_at IS NULL
       RETURNING *`,
      [id, ...values]
    );
    return rows[0] || null;
  },

  softDelete: async (id) => {
    const { rows } = await pool.query(
      `UPDATE markets SET deleted_at = now(), updated_at = now()
       WHERE id = $1 AND deleted_at IS NULL
       RETURNING id`,
      [id]
    );
    return rows[0] || null;
  },

  list: async ({ page, limit, search, status }) => {
    const offset = (page - 1) * limit;
    const params = [];
    let whereClause = 'WHERE deleted_at IS NULL';
    if (status) whereClause += ` AND is_active = ${status === 'active'}`;

    if (search) {
      params.push(`%${search}%`);
      whereClause += ` AND (name ILIKE $${params.length} OR state ILIKE $${params.length} OR district ILIKE $${params.length})`;
    }

    const listParams = [...params, limit, offset];
    const { rows } = await pool.query(
      `SELECT * FROM markets ${whereClause}
       ORDER BY name ASC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      listParams
    );

    const { rows: countRows } = await pool.query(
      `SELECT COUNT(*)::int AS total FROM markets ${whereClause}`,
      params
    );

    return { items: rows, total: countRows[0].total };
  },
};

module.exports = marketsRepository;
