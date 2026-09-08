const mlServiceClient = require("../../integrations/mlService.client");
const env = require("../../config/env");
const predictionsRepository = require("./predictions.repository");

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

const predictionsService = {
  getPrediction: async ({
    cropId,
    marketId,
    horizon,
    requestedBy,
    persist = true,
  }) => {
    const key = `${cropId}:${marketId || "*"}:${horizon}`;
    const cached = cacheGet(key);
    if (cached) return cached;

    const { data } = await mlServiceClient.post("/api/v1/predict", {
      crop_id: cropId,
      market_id: marketId,
      horizon,
    });

    cacheSet(key, data);
    if (persist)
      await predictionsRepository.create({ prediction: data, requestedBy });
    return data;
  },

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
