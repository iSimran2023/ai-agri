import apiClient from "./apiClient";

// Gateway-only: talks to Express's /admin/* routes, which themselves proxy
// the ML service's evaluation/selection/training views. The browser never
// calls the ML service directly.
const mlPerformanceService = {
  getModelStatus: ({ cropId, marketId } = {}) =>
    apiClient
      .get("/admin/models", { params: { cropId, marketId } })
      .then((res) => res.data.data),

  // The manual "Train Models" operation — can take a couple of minutes
  // (three models, including ARIMA/SARIMA grid searches), so no client-side
  // timeout override here; Express's own ML-call timeout is the real bound.
  trainModels: ({ cropId, marketId, horizon, csv }) =>
    apiClient.post("/admin/train", { cropId, marketId, horizon, csv }).then((res) => res.data),

  getTrainingRuns: ({ cropId, marketId } = {}) =>
    apiClient
      .get("/admin/training-runs", { params: { cropId, marketId } })
      .then((res) => res.data.data),
};

export default mlPerformanceService;
