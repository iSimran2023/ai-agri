const predictionsService = require("../predictions/predictions.service");
const { recommend } = require("./recommendation");

const advisoryService = {
  recommend,

  getAdvisory: async ({ cropId, marketId, horizon }) => {
    // predictionsService already computes this same recommendation (it's
    // stored as part of every prediction's metadata), so reuse it instead
    // of recomputing — one decision function, one call site.
    const p = await predictionsService.getPrediction({
      cropId,
      marketId,
      horizon,
      persist: false,
    });

    return {
      crop_id: p.crop_id,
      market_id: p.market_id,
      current_price: p.current_price,
      predicted_price: p.predicted_price,
      forecast_date: p.forecast_date,
      ...p.recommendation,
    };
  },
};

module.exports = advisoryService;
