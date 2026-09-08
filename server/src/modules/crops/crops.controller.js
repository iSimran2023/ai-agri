const cropsService = require('./crops.service');

const cropsController = {
  create: async (req, res) => {
    const crop = await cropsService.createCrop(req.body);
    res.status(201).json({ success: true, data: crop, error: null, message: 'Crop created' });
  },

  getById: async (req, res) => {
    const crop = await cropsService.getCropById(req.params.id);
    res.json({ success: true, data: crop, error: null, message: 'Crop fetched' });
  },

  update: async (req, res) => {
    const crop = await cropsService.updateCrop(req.params.id, req.updateFields);
    res.json({ success: true, data: crop, error: null, message: 'Crop updated' });
  },

  remove: async (req, res) => {
    await cropsService.deleteCrop(req.params.id);
    res.json({ success: true, data: null, error: null, message: 'Crop deleted' });
  },

  list: async (req, res) => {
    const result = await cropsService.listCrops(req.listQuery);
    res.json({ success: true, data: result, error: null, message: 'Crops fetched' });
  },
};

module.exports = cropsController;
