const AppError = require('../../utils/AppError');

const adminValidation = {
  validateTrain: (req, res, next) => {
    const { cropId, marketId, horizon, csv } = req.body || {};

    const crop = Number(cropId);
    if (!Number.isInteger(crop) || crop <= 0) {
      return next(new AppError('cropId must be a positive integer', 400, 'ValidationError'));
    }

    const market = Number(marketId);
    if (!Number.isInteger(market) || market <= 0) {
      return next(new AppError('marketId must be a positive integer', 400, 'ValidationError'));
    }

    const days = horizon !== undefined ? Number(horizon) : 7;
    if (!Number.isInteger(days) || days < 1 || days > 30) {
      return next(new AppError('horizon must be an integer between 1 and 30', 400, 'ValidationError'));
    }

    if (typeof csv !== 'string' || !csv.trim()) {
      return next(new AppError('Upload a price-history CSV to train on', 400, 'ValidationError'));
    }

    req.trainRequest = { cropId: crop, marketId: market, horizon: days, csv };
    next();
  },
};

module.exports = adminValidation;
