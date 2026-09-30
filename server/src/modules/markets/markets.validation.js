const AppError = require('../../utils/AppError');

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function isValidCoordinate(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

const marketsValidation = {
  validateCreate: (req, res, next) => {
    const { name, state, district, latitude, longitude } = req.body || {};

    if (!isNonEmptyString(name) || name.length > 150) {
      return next(new AppError('name is required (max 150 chars)', 400, 'ValidationError'));
    }
    if (!isNonEmptyString(state) || state.length > 100) {
      return next(new AppError('state is required (max 100 chars)', 400, 'ValidationError'));
    }
    if (district !== undefined && district !== null && (typeof district !== 'string' || district.length > 100)) {
      return next(new AppError('district must be a string (max 100 chars)', 400, 'ValidationError'));
    }
    if (latitude !== undefined && latitude !== null && !isValidCoordinate(Number(latitude))) {
      return next(new AppError('latitude must be a number', 400, 'ValidationError'));
    }
    if (longitude !== undefined && longitude !== null && !isValidCoordinate(Number(longitude))) {
      return next(new AppError('longitude must be a number', 400, 'ValidationError'));
    }

    req.body.name = name.trim();
    req.body.state = state.trim();
    req.body.district = district ? district.trim() : null;
    req.body.latitude = latitude !== undefined && latitude !== null && latitude !== '' ? Number(latitude) : null;
    req.body.longitude = longitude !== undefined && longitude !== null && longitude !== '' ? Number(longitude) : null;
    next();
  },

  validateUpdate: (req, res, next) => {
    const { name, state, district, latitude, longitude, isActive } = req.body || {};
    const allowed = {};

    if (name !== undefined) {
      if (!isNonEmptyString(name) || name.length > 150) {
        return next(new AppError('name must be a non-empty string (max 150 chars)', 400, 'ValidationError'));
      }
      allowed.name = name.trim();
    }
    if (state !== undefined) {
      if (!isNonEmptyString(state) || state.length > 100) {
        return next(new AppError('state must be a non-empty string (max 100 chars)', 400, 'ValidationError'));
      }
      allowed.state = state.trim();
    }
    if (district !== undefined) {
      if (district !== null && (typeof district !== 'string' || district.length > 100)) {
        return next(new AppError('district must be a string (max 100 chars)', 400, 'ValidationError'));
      }
      allowed.district = district ? district.trim() : null;
    }
    if (latitude !== undefined) {
      if (latitude !== null && latitude !== '' && !isValidCoordinate(Number(latitude))) {
        return next(new AppError('latitude must be a number', 400, 'ValidationError'));
      }
      allowed.latitude = latitude !== null && latitude !== '' ? Number(latitude) : null;
    }
    if (longitude !== undefined) {
      if (longitude !== null && longitude !== '' && !isValidCoordinate(Number(longitude))) {
        return next(new AppError('longitude must be a number', 400, 'ValidationError'));
      }
      allowed.longitude = longitude !== null && longitude !== '' ? Number(longitude) : null;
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

module.exports = marketsValidation;
