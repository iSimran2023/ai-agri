// Typed calls into the ML service, on top of the retrying/error-translating
// axios instance in mlService.client.js. Callers (PredictionService,
// ModelEvaluationService) talk to this, never to axios or a raw URL string —
// one place knows the ML service's actual request/response shape.
const http = require("./mlService.client");
const env = require("../config/env");

const mlClient = {
  predict: async ({ cropId, marketId, horizon, modelName }) => {
    const { data } = await http.post("/api/v1/predict", {
      crop_id: cropId,
      market_id: marketId,
      horizon,
      model_name: modelName,
    });
    return data;
  },

  // Admin/evaluation view: every trained model's metrics plus the
  // currently-selected production model, per crop/market.
  getModelStatus: async ({ cropId, marketId } = {}) => {
    const { data } = await http.get("/api/v1/admin/models", {
      params: { crop_id: cropId, market_id: marketId },
    });
    return data;
  },

  // The manual "Train Models" admin operation: dataset -> validate ->
  // preprocess -> train ARIMA/SARIMA/XGBoost -> evaluate -> compare with the
  // current production model -> deploy only if genuinely better. Mutates
  // model state, so it must not be blindly retried like a read, and it needs
  // far longer than the default request timeout.
  retrain: async ({ cropId, marketId, horizon, csvPath }) => {
    const { data } = await http.post(
      "/api/v1/admin/train",
      { crop_id: cropId, market_id: marketId, horizon, csv_path: csvPath },
      { timeout: env.mlTrainTimeoutMs, retry: false },
    );
    return data;
  },

  // Past training result records for this crop/market, newest first.
  getTrainingRuns: async ({ cropId, marketId } = {}) => {
    const { data } = await http.get("/api/v1/admin/training-runs", {
      params: { crop_id: cropId, market_id: marketId },
    });
    return data;
  },
};

module.exports = mlClient;
