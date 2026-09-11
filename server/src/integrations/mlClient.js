// Typed calls into the ML service, on top of the retrying/error-translating
// axios instance in mlService.client.js. Callers (PredictionService,
// ModelEvaluationService) talk to this, never to axios or a raw URL string —
// one place knows the ML service's actual request/response shape.
const http = require("./mlService.client");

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
};

module.exports = mlClient;
