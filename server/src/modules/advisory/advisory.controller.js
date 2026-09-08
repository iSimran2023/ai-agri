const advisoryService = require('./advisory.service');

const advisoryController = {
  advise: async (req, res) => {
    const advice = await advisoryService.getAdvisory(req.predictionQuery);
    res.json({ success: true, data: advice, error: null, message: 'Advisory generated' });
  },
};

module.exports = advisoryController;
