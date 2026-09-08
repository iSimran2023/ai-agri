const { randomUUID } = require("crypto");
const pool = require("../../config/db");

const predictionsRepository = {
  create: async ({ prediction, requestedBy }) => {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const predictionId = randomUUID();
      const { rows } = await client.query(
        `INSERT INTO predictions
          (id, crop_id, market_id, requested_by, target_date, predicted_price, confidence_score, model_version)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id`,
        [
          predictionId,
          prediction.crop_id,
          prediction.market_id,
          requestedBy || null,
          prediction.forecast_date,
          prediction.predicted_price,
          prediction.confidence,
          prediction.model_version,
        ],
      );

      await client.query(
        `INSERT INTO prediction_logs
          (prediction_id, request_payload, response_payload, status)
         VALUES ($1, $2, $3, 'success')`,
        [predictionId, null, JSON.stringify(prediction)],
      );
      await client.query("COMMIT");
      return rows[0].id;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  },

  list: async ({
    requestedBy,
    cropId,
    marketId,
    dateFrom,
    dateTo,
    page,
    limit,
  }) => {
    const params = [];
    const conditions = [];
    if (requestedBy) {
      params.push(requestedBy);
      conditions.push(`p.requested_by = $${params.length}`);
    }
    if (cropId) {
      params.push(cropId);
      conditions.push(`p.crop_id = $${params.length}`);
    }
    if (marketId) {
      params.push(marketId);
      conditions.push(`p.market_id = $${params.length}`);
    }
    if (dateFrom) {
      params.push(dateFrom);
      conditions.push(`p.created_at::date >= $${params.length}`);
    }
    if (dateTo) {
      params.push(dateTo);
      conditions.push(`p.created_at::date <= $${params.length}`);
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";
    const offset = (page - 1) * limit;
    const listParams = [...params, limit, offset];
    const { rows } = await pool.query(
      `SELECT
        p.id,
        p.created_at AS prediction_date,
        p.crop_id,
        c.name AS crop_name,
        c.variety AS crop_variety,
        c.unit,
        p.market_id,
        m.name AS market_name,
        p.predicted_price,
        p.confidence_score AS confidence,
        p.model_version,
        p.target_date AS forecast_date,
        latest_price.modal_price AS current_price,
        log.response_payload ->> 'trend' AS trend,
        log.response_payload ->> 'change_pct' AS change_pct,
        log.response_payload ->> 'volatility_pct' AS volatility_pct,
        log.response_payload ->> 'holdout_mae' AS holdout_mae
       FROM predictions p
       JOIN crops c ON c.id = p.crop_id
       JOIN markets m ON m.id = p.market_id
       LEFT JOIN LATERAL (
         SELECT modal_price
         FROM historical_crop_prices h
         WHERE h.crop_id = p.crop_id AND h.market_id = p.market_id AND h.price_date <= p.target_date
         ORDER BY h.price_date DESC
         LIMIT 1
       ) latest_price ON true
       LEFT JOIN LATERAL (
         SELECT response_payload
         FROM prediction_logs l
         WHERE l.prediction_id = p.id AND l.status = 'success'
         ORDER BY l.created_at DESC
         LIMIT 1
       ) log ON true
       ${whereClause}
       ORDER BY p.created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      listParams,
    );

    const { rows: countRows } = await pool.query(
      `SELECT COUNT(*)::int AS total FROM predictions p ${whereClause}`,
      params,
    );
    return { items: rows, total: countRows[0].total };
  },
};

module.exports = predictionsRepository;
