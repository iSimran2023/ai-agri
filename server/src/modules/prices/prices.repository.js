const pool = require('../../config/db');

const pricesRepository = {
  create: async ({ crop_id, market_id, price_date, min_price, max_price, modal_price, source }) => {
    const { rows } = await pool.query(
      `INSERT INTO historical_crop_prices (crop_id, market_id, price_date, min_price, max_price, modal_price, source)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [crop_id, market_id, price_date, min_price, max_price, modal_price, source || null]
    );
    return rows[0];
  },

  findById: async (id) => {
    const { rows } = await pool.query(`SELECT * FROM historical_crop_prices WHERE id = $1`, [id]);
    return rows[0] || null;
  },

  update: async (id, fields) => {
    const columns = Object.keys(fields);
    if (columns.length === 0) return pricesRepository.findById(id);

    const setClause = columns.map((col, i) => `${col} = $${i + 2}`).join(', ');
    const values = columns.map((col) => fields[col]);

    const { rows } = await pool.query(
      `UPDATE historical_crop_prices SET ${setClause}
       WHERE id = $1
       RETURNING *`,
      [id, ...values]
    );
    return rows[0] || null;
  },

  remove: async (id) => {
    const { rows } = await pool.query(
      `DELETE FROM historical_crop_prices WHERE id = $1 RETURNING id`,
      [id]
    );
    return rows[0] || null;
  },

  list: async ({ page, limit, dateFrom, dateTo, cropId, marketId }) => {
    const offset = (page - 1) * limit;
    const conditions = [];
    const params = [];

    if (dateFrom) {
      params.push(dateFrom);
      conditions.push(`price_date >= $${params.length}`);
    }
    if (dateTo) {
      params.push(dateTo);
      conditions.push(`price_date <= $${params.length}`);
    }
    if (cropId) {
      params.push(cropId);
      conditions.push(`crop_id = $${params.length}`);
    }
    if (marketId) {
      params.push(marketId);
      conditions.push(`market_id = $${params.length}`);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const { rows } = await pool.query(
      `SELECT * FROM historical_crop_prices ${whereClause}
       ORDER BY price_date DESC, id DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    );

    const { rows: countRows } = await pool.query(
      `SELECT COUNT(*)::int AS total FROM historical_crop_prices ${whereClause}`,
      params
    );

    return { items: rows, total: countRows[0].total };
  },

  bulkUpsert: async (rows) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      let count = 0;
      for (const row of rows) {
        await client.query(
          `INSERT INTO historical_crop_prices (crop_id, market_id, price_date, min_price, max_price, modal_price, source)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (crop_id, market_id, price_date)
           DO UPDATE SET min_price = EXCLUDED.min_price,
                         max_price = EXCLUDED.max_price,
                         modal_price = EXCLUDED.modal_price,
                         source = EXCLUDED.source`,
          [row.crop_id, row.market_id, row.price_date, row.min_price, row.max_price, row.modal_price, row.source || null]
        );
        count += 1;
      }
      await client.query('COMMIT');
      return count;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  },
};

module.exports = pricesRepository;
