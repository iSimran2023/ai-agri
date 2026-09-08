const pricesService = require('./prices.service');

const pricesController = {
  create: async (req, res) => {
    const price = await pricesService.createPrice(req.body);
    res.status(201).json({ success: true, data: price, error: null, message: 'Price created' });
  },

  update: async (req, res) => {
    const price = await pricesService.updatePrice(req.params.id, req.updateFields);
    res.json({ success: true, data: price, error: null, message: 'Price updated' });
  },

  remove: async (req, res) => {
    await pricesService.deletePrice(req.params.id);
    res.json({ success: true, data: null, error: null, message: 'Price deleted' });
  },

  list: async (req, res) => {
    const result = await pricesService.listPrices(req.listQuery);
    res.json({ success: true, data: result, error: null, message: 'Prices fetched' });
  },

  uploadCsv: async (req, res) => {
    const result = await pricesService.importCsv(req.file.buffer);
    res.status(201).json({ success: true, data: result, error: null, message: 'CSV imported' });
  },
};

module.exports = pricesController;
