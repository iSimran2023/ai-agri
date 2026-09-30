const mlClient = require("../../integrations/mlClient");
const mlServiceClient = require("../../integrations/mlService.client");
const env = require("../../config/env");
const AppError = require("../../utils/AppError");
const { recommend } = require("../advisory/recommendation");
const predictionsRepository = require("./predictions.repository");
const logger = require("../../utils/logger");

// ponytail: process-local cache. Predictions only change when a model is
// retrained (daily at most), so a short TTL is safe. Move to Redis if this
// runs on more than one instance and the cache hit rate starts mattering.
const CACHE_MAX_ENTRIES = 500;
const cache = new Map();

function cacheGet(key) {
  const hit = cache.get(key);
  if (!hit) return undefined;
  if (hit.expiresAt <= Date.now()) {
    cache.delete(key);
    return undefined;
  }
  return hit.value;
}

function cacheSet(key, value) {
  // Map keeps insertion order, so the first key is the oldest — plain FIFO,
  // which is enough when every entry expires on the same TTL anyway.
  if (cache.size >= CACHE_MAX_ENTRIES) cache.delete(cache.keys().next().value);
  cache.set(key, { value, expiresAt: Date.now() + env.predictionCacheTtlMs });
}

// The ML service is a separate process on its own release cycle — a bad
// deploy there should surface as "invalid response", not a confusing crash
// somewhere downstream (recommend() dividing by an undefined price, the DB
// insert failing on a NULL NOT NULL column, etc).
function assertValidMlResponse(data) {
  const required = ["crop_id", "market_id", "predicted_price", "current_price", "model_name", "model_version", "forecast_date"];
  const missing = required.filter((k) => data == null || data[k] === undefined || data[k] === null);
  if (missing.length || typeof data.predicted_price !== "number" || typeof data.current_price !== "number") {
    throw new AppError(
      `Prediction service returned an invalid response (missing/invalid: ${missing.join(", ") || "price fields"})`,
      502,
      "BadGateway",
    );
  }
}

const predictionsService = {
  getPrediction: async ({
    cropId,
    marketId,
    horizon,
    modelName,
    requestedBy,
    persist = true,
  }) => {
    const key = `${cropId}:${marketId || "*"}:${horizon}:${modelName || "*"}`;
    const cached = cacheGet(key);
    if (cached) return cached;

    const requestPayload = { cropId, marketId, horizon, modelName };
    const startedAt = Date.now();

    let data;
    try {
      data = await mlClient.predict(requestPayload);
    } catch (error) {
      // Every failure mode (service down, timed out, 4xx/5xx from the ML
      // service) has already been normalized to an AppError by mlService.client;
      // just record it against the audit trail and let it propagate.
      const status = error.name === "Timeout" ? "timeout" : "failure";
      const latencyMs = Date.now() - startedAt;
      predictionsRepository
        .logFailure({ requestPayload, status, errorMessage: error.message, latencyMs })
        .catch((logErr) => logger.error("failed to record prediction failure log:", logErr.message));
      throw error;
    }

    assertValidMlResponse(data);

    const recommendation = recommend({
      currentPrice: data.current_price,
      predictedPrice: data.predicted_price,
      volatilityPct: data.volatility_pct ?? 0,
      confidence: data.confidence ?? 1,
      horizon: data.horizon,
      trend: data.trend,
    });
    const prediction = { ...data, recommendation };

    cacheSet(key, prediction);
    if (persist) {
      await predictionsRepository.create({
        prediction,
        requestedBy,
        requestPayload,
        latencyMs: Date.now() - startedAt,
      });
    }
    return prediction;
  },

  // Which (crop, market) pairs have a trained model. The UI drives its dropdowns
  // off this so an untrained pair is never offerable in the first place.
  listTrainedPairs: async () =>
    (await mlServiceClient.get("/api/v1/models")).data,

  listHistory: async ({
    requestedBy,
    cropId,
    marketId,
    dateFrom,
    dateTo,
    page,
    limit,
  }) =>
    predictionsRepository.list({
      requestedBy,
      cropId,
      marketId,
      dateFrom,
      dateTo,
      page,
      limit,
    }),

  // Called after a retrain so stale forecasts do not outlive the model.
  clearCache: () => cache.clear(),
};

module.exports = predictionsService;
