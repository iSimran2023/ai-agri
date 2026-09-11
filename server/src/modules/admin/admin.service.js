const mlClient = require("../../integrations/mlClient");

// Thin gateway over the ML service's admin view — Express stays the only
// thing the browser (or anything outside this network) ever talks to; the
// FastAPI service itself is never exposed publicly. See predict/decision
// docs in ml-service/app/api/v1/endpoints/admin.py for what this proxies.
const adminService = {
  getModelStatus: ({ cropId, marketId } = {}) =>
    mlClient.getModelStatus({ cropId, marketId }),
};

module.exports = adminService;
