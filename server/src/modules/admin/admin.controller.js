const adminService = require('./admin.service');

async function ping(req, res, next) {
  try {
    res.json({ success: true, data: { admin: req.user }, error: null, message: 'Admin access confirmed' });
  } catch (err) {
    next(err);
  }
}

async function modelStatus(req, res) {
  const cropId = req.query.cropId !== undefined ? Number(req.query.cropId) : undefined;
  const marketId = req.query.marketId !== undefined ? Number(req.query.marketId) : undefined;
  const status = await adminService.getModelStatus({ cropId, marketId });
  res.json({ success: true, data: status, error: null, message: 'Model status fetched' });
}

module.exports = { ping, modelStatus };
