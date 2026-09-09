const marketsService = require('./markets.service');

const marketsController = {
  create: async (req, res) => {
    const market = await marketsService.createMarket(req.body);
    res.status(201).json({ success: true, data: market, error: null, message: 'Market created' });
  },

  getById: async (req, res) => {
    const market = await marketsService.getMarketById(req.params.id);
    res.json({ success: true, data: market, error: null, message: 'Market fetched' });
  },

  update: async (req, res) => {
    const market = await marketsService.updateMarket(req.params.id, req.updateFields);
    res.json({ success: true, data: market, error: null, message: 'Market updated' });
  },

  remove: async (req, res) => {
    await marketsService.deleteMarket(req.params.id);
    res.json({ success: true, data: null, error: null, message: 'Market deleted' });
  },

  list: async (req, res) => {
    const result = await marketsService.listMarkets(req.listQuery);
    res.json({ success: true, data: result, error: null, message: 'Markets fetched' });
  },
};

module.exports = marketsController;
