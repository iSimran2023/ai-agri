import apiClient from "./apiClient";

const predictionsService = {
  predict: (cropId, { marketId, horizon } = {}) =>
    apiClient
      .post("/predictions", { cropId, marketId, horizon })
      .then((res) => res.data.data),

  // Same forecast, plus the SELL/HOLD/MONITOR call and its reasoning.
  advise: (cropId, { marketId, horizon } = {}) =>
    apiClient
      .post("/advisory", { cropId, marketId, horizon })
      .then((res) => res.data.data),

  // The (crop, market) pairs that actually have a trained model.
  models: () => apiClient.get("/predictions/models").then((res) => res.data.data),

  history: (params) =>
    apiClient
      .get("/predictions/history", { params })
      .then((res) => res.data.data),
};

export default predictionsService;
