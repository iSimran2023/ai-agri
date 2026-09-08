const predictionsService = require("./predictions.service");

const predictionsController = {
  predict: async (req, res) => {
    const prediction = await predictionsService.getPrediction({
      ...req.predictionQuery,
      requestedBy: req.user.id,
    });
    res.json({
      success: true,
      data: prediction,
      error: null,
      message: "Prediction fetched",
    });
  },

  history: async (req, res) => {
    const result = await predictionsService.listHistory({
      ...req.historyQuery,
      requestedBy: req.user.id,
    });
    res.json({
      success: true,
      data: result,
      error: null,
      message: "Prediction history fetched",
    });
  },
};

module.exports = predictionsController;
