const mlClient = require("../../integrations/mlClient");
const predictionsService = require("../predictions/predictions.service");
const logger = require("../../utils/logger");

// Thin gateway over the ML service's admin view — Express stays the only
// thing the browser (or anything outside this network) ever talks to; the
// FastAPI service itself is never exposed publicly. See predict/decision
// docs in ml-service/app/api/v1/endpoints/admin.py for what this proxies.
const adminService = {
  getModelStatus: ({ cropId, marketId } = {}) =>
    mlClient.getModelStatus({ cropId, marketId }),

  // Manual "Train Models" operation. The ML service itself enforces the
  // "never auto-replace a better production model" guard; this layer's only
  // extra job is clearing the prediction cache when a retrain actually
  // deployed a new model, so the next /predictions call cannot serve a
  // forecast from the model that was just replaced.
  retrainModel: async ({ cropId, marketId, horizon, csvPath }) => {
    const record = await mlClient.retrain({ cropId, marketId, horizon, csvPath });
    if (record.deployed) {
      predictionsService.clearCache();
      logger.info(`admin retrain: deployed ${record.selected_model} for crop=${cropId} market=${marketId}, prediction cache cleared`);
    } else {
      logger.info(`admin retrain: kept current production model for crop=${cropId} market=${marketId} (status=${record.training_status})`);
    }
    return record;
  },

  getTrainingRuns: ({ cropId, marketId } = {}) =>
    mlClient.getTrainingRuns({ cropId, marketId }),
};

module.exports = adminService;
