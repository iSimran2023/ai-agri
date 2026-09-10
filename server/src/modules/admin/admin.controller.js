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

async function trainModels(req, res) {
  const { cropId, marketId, horizon, csvPath } = req.trainRequest;
  const record = await adminService.retrainModel({ cropId, marketId, horizon, csvPath });
  const message = record.deployed
    ? `Training complete — ${record.selected_model} deployed as the new production model.`
    : record.training_status === 'failed'
      ? 'Training failed — see errors in the result.'
      : 'Training complete — current production model performed as well or better, so it was kept.';
  res.json({ success: true, data: record, error: null, message });
}

async function trainingRuns(req, res) {
  const cropId = req.query.cropId !== undefined ? Number(req.query.cropId) : undefined;
  const marketId = req.query.marketId !== undefined ? Number(req.query.marketId) : undefined;
  const runs = await adminService.getTrainingRuns({ cropId, marketId });
  res.json({ success: true, data: runs, error: null, message: 'Training run history fetched' });
}

module.exports = { ping, modelStatus, trainModels, trainingRuns };
