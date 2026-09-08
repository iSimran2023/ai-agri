const AppError = require('../../utils/AppError');

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isPositiveInt(value) {
  return Number.isInteger(value) && value > 0;
}

function isValidDate(value) {
  return typeof value === 'string' && DATE_RE.test(value) && !Number.isNaN(Date.parse(value));
}

function isNonNegativeNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

// Validates one price record's business rules (shared by single insert and CSV rows).
// Returns an error message string, or null if valid.
function validatePriceFields({ crop_id, market_id, price_date, min_price, max_price, modal_price }) {
  if (!isPositiveInt(crop_id)) return 'crop_id must be a positive integer';
  if (!isPositiveInt(market_id)) return 'market_id must be a positive integer';
  if (!isValidDate(price_date)) return 'price_date must be a valid date (YYYY-MM-DD)';
  if (!isNonNegativeNumber(min_price)) return 'min_price must be a non-negative number';
  if (!isNonNegativeNumber(max_price)) return 'max_price must be a non-negative number';
  if (!isNonNegativeNumber(modal_price)) return 'modal_price must be a non-negative number';
  if (!(min_price <= modal_price && modal_price <= max_price)) {
    return 'prices must satisfy min_price <= modal_price <= max_price';
  }
  return null;
}

const pricesValidation = {
  validateCreate: (req, res, next) => {
    const body = req.body || {};
    const parsed = {
      crop_id: Number(body.crop_id),
      market_id: Number(body.market_id),
      price_date: body.price_date,
      min_price: Number(body.min_price),
      max_price: Number(body.max_price),
      modal_price: Number(body.modal_price),
      source: body.source,
    };

    const error = validatePriceFields(parsed);
    if (error) return next(new AppError(error, 400, 'ValidationError'));

    req.body = parsed;
    next();
  },

  validateUpdate: (req, res, next) => {
    const body = req.body || {};
    const allowed = {};

    if (body.min_price !== undefined) allowed.min_price = Number(body.min_price);
    if (body.max_price !== undefined) allowed.max_price = Number(body.max_price);
    if (body.modal_price !== undefined) allowed.modal_price = Number(body.modal_price);
    if (body.source !== undefined) allowed.source = body.source;

    if (Object.keys(allowed).length === 0) {
      return next(new AppError('At least one field must be provided', 400, 'ValidationError'));
    }

    for (const key of ['min_price', 'max_price', 'modal_price']) {
      if (allowed[key] !== undefined && !isNonNegativeNumber(allowed[key])) {
        return next(new AppError(`${key} must be a non-negative number`, 400, 'ValidationError'));
      }
    }
    if (
      allowed.min_price !== undefined &&
      allowed.modal_price !== undefined &&
      allowed.max_price !== undefined &&
      !(allowed.min_price <= allowed.modal_price && allowed.modal_price <= allowed.max_price)
    ) {
      return next(new AppError('prices must satisfy min_price <= modal_price <= max_price', 400, 'ValidationError'));
    }

    req.updateFields = allowed;
    next();
  },

  validateIdParam: (req, res, next) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return next(new AppError('id must be a positive integer', 400, 'ValidationError'));
    }
    req.params.id = id;
    next();
  },

  validateListQuery: (req, res, next) => {
    const page = req.query.page !== undefined ? Number(req.query.page) : 1;
    const limit = req.query.limit !== undefined ? Number(req.query.limit) : 20;
    const { dateFrom, dateTo, cropId, marketId } = req.query;

    if (!Number.isInteger(page) || page < 1) {
      return next(new AppError('page must be a positive integer', 400, 'ValidationError'));
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      return next(new AppError('limit must be an integer between 1 and 100', 400, 'ValidationError'));
    }
    if (dateFrom !== undefined && !isValidDate(dateFrom)) {
      return next(new AppError('dateFrom must be a valid date (YYYY-MM-DD)', 400, 'ValidationError'));
    }
    if (dateTo !== undefined && !isValidDate(dateTo)) {
      return next(new AppError('dateTo must be a valid date (YYYY-MM-DD)', 400, 'ValidationError'));
    }
    if (dateFrom && dateTo && dateFrom > dateTo) {
      return next(new AppError('dateFrom must be before or equal to dateTo', 400, 'ValidationError'));
    }

    req.listQuery = {
      page,
      limit,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
      cropId: cropId !== undefined ? Number(cropId) : undefined,
      marketId: marketId !== undefined ? Number(marketId) : undefined,
    };
    next();
  },

  validateCsvUpload: (req, res, next) => {
    if (!req.file) {
      return next(new AppError('A CSV file is required (field name: file)', 400, 'ValidationError'));
    }
    if (!req.file.originalname.toLowerCase().endsWith('.csv')) {
      return next(new AppError('Uploaded file must be a .csv file', 400, 'ValidationError'));
    }
    next();
  },

  validatePriceFields,
};

module.exports = pricesValidation;
