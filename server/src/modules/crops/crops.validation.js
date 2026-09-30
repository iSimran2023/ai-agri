const AppError = require('../../utils/AppError');

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

const cropsValidation = {
  validateCreate: (req, res, next) => {
    const { name, variety, unit } = req.body || {};

    if (!isNonEmptyString(name) || name.length > 100) {
      return next(new AppError('name is required (max 100 chars)', 400, 'ValidationError'));
    }
    if (variety !== undefined && (typeof variety !== 'string' || variety.length > 100)) {
      return next(new AppError('variety must be a string (max 100 chars)', 400, 'ValidationError'));
    }
    if (unit !== undefined && (typeof unit !== 'string' || unit.length > 20)) {
      return next(new AppError('unit must be a string (max 20 chars)', 400, 'ValidationError'));
    }

    req.body.name = name.trim();
    if (variety) req.body.variety = variety.trim();
    if (unit) req.body.unit = unit.trim();
    next();
  },

  validateUpdate: (req, res, next) => {
    const { name, variety, unit, isActive } = req.body || {};
    const allowed = {};

    if (name !== undefined) {
      if (!isNonEmptyString(name) || name.length > 100) {
        return next(new AppError('name must be a non-empty string (max 100 chars)', 400, 'ValidationError'));
      }
      allowed.name = name.trim();
    }
    if (variety !== undefined) {
      if (variety !== null && (typeof variety !== 'string' || variety.length > 100)) {
        return next(new AppError('variety must be a string (max 100 chars)', 400, 'ValidationError'));
      }
      allowed.variety = variety ? variety.trim() : null;
    }
    if (unit !== undefined) {
      if (typeof unit !== 'string' || unit.length > 20) {
        return next(new AppError('unit must be a string (max 20 chars)', 400, 'ValidationError'));
      }
      allowed.unit = unit.trim();
    }
    if (isActive !== undefined) {
      if (typeof isActive !== 'boolean') {
        return next(new AppError('isActive must be a boolean', 400, 'ValidationError'));
      }
      allowed.is_active = isActive;
    }

    if (Object.keys(allowed).length === 0) {
      return next(new AppError('At least one field must be provided', 400, 'ValidationError'));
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

    if (!Number.isInteger(page) || page < 1) {
      return next(new AppError('page must be a positive integer', 400, 'ValidationError'));
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > 200) {
      return next(new AppError('limit must be an integer between 1 and 200', 400, 'ValidationError'));
    }
    const { status } = req.query;
    if (status !== undefined && status !== 'active' && status !== 'inactive') {
      return next(new AppError('status must be active or inactive', 400, 'ValidationError'));
    }

    req.listQuery = {
      page,
      limit,
      status,
      search: typeof req.query.search === 'string' ? req.query.search.trim() : undefined,
    };
    next();
  },
};

module.exports = cropsValidation;
