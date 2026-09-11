const AppError = require("../../utils/AppError");

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MODEL_NAMES = ["arima", "sarima", "xgboost"];

const predictionsValidation = {
  validatePredict: (req, res, next) => {
    const { cropId, marketId, horizon, modelName } = req.body || {};

    const crop = Number(cropId);
    if (!Number.isInteger(crop) || crop <= 0) {
      return next(
        new AppError(
          "cropId must be a positive integer",
          400,
          "ValidationError",
        ),
      );
    }

    let market;
    if (marketId !== undefined && marketId !== null) {
      market = Number(marketId);
      if (!Number.isInteger(market) || market <= 0) {
        return next(
          new AppError(
            "marketId must be a positive integer",
            400,
            "ValidationError",
          ),
        );
      }
    }

    const days = horizon !== undefined ? Number(horizon) : 7;
    if (!Number.isInteger(days) || days < 1 || days > 30) {
      return next(
        new AppError(
          "horizon must be an integer between 1 and 30",
          400,
          "ValidationError",
        ),
      );
    }

    if (modelName !== undefined && !MODEL_NAMES.includes(modelName)) {
      return next(
        new AppError(
          `modelName must be one of ${MODEL_NAMES.join(", ")}`,
          400,
          "ValidationError",
        ),
      );
    }

    req.predictionQuery = { cropId: crop, marketId: market, horizon: days, modelName };
    next();
  },

  validateHistory: (req, res, next) => {
    const page = req.query.page !== undefined ? Number(req.query.page) : 1;
    const limit = req.query.limit !== undefined ? Number(req.query.limit) : 20;
    const cropId =
      req.query.cropId !== undefined ? Number(req.query.cropId) : undefined;
    const marketId =
      req.query.marketId !== undefined ? Number(req.query.marketId) : undefined;
    const { dateFrom, dateTo } = req.query;

    if (!Number.isInteger(page) || page < 1)
      return next(
        new AppError("page must be a positive integer", 400, "ValidationError"),
      );
    if (!Number.isInteger(limit) || limit < 1 || limit > 100)
      return next(
        new AppError("limit must be between 1 and 100", 400, "ValidationError"),
      );
    if (cropId !== undefined && (!Number.isInteger(cropId) || cropId <= 0))
      return next(
        new AppError(
          "cropId must be a positive integer",
          400,
          "ValidationError",
        ),
      );
    if (
      marketId !== undefined &&
      (!Number.isInteger(marketId) || marketId <= 0)
    )
      return next(
        new AppError(
          "marketId must be a positive integer",
          400,
          "ValidationError",
        ),
      );
    if (dateFrom && !DATE_RE.test(dateFrom))
      return next(
        new AppError("dateFrom must be YYYY-MM-DD", 400, "ValidationError"),
      );
    if (dateTo && !DATE_RE.test(dateTo))
      return next(
        new AppError("dateTo must be YYYY-MM-DD", 400, "ValidationError"),
      );
    if (dateFrom && dateTo && dateFrom > dateTo)
      return next(
        new AppError(
          "dateFrom must be before or equal to dateTo",
          400,
          "ValidationError",
        ),
      );

    req.historyQuery = { page, limit, cropId, marketId, dateFrom, dateTo };
    next();
  },
};

module.exports = predictionsValidation;
