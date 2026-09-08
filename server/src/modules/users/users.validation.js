const AppError = require("../../utils/AppError");
const roles = ["admin", "analyst", "farmer"];
const emailPattern = /^\S+@\S+\.\S+$/;

function fields(body, partial = false) {
  const result = {};
  if (!partial || body.fullName !== undefined) {
    if (
      typeof body.fullName !== "string" ||
      !body.fullName.trim() ||
      body.fullName.trim().length > 150
    )
      throw new AppError(
        "fullName is required (max 150 chars)",
        400,
        "ValidationError",
      );
    result.fullName = body.fullName.trim();
  }
  if (!partial || body.email !== undefined) {
    if (typeof body.email !== "string" || !emailPattern.test(body.email.trim()))
      throw new AppError("A valid email is required", 400, "ValidationError");
    result.email = body.email.trim().toLowerCase();
  }
  if (!partial || body.role !== undefined) {
    if (!roles.includes(body.role))
      throw new AppError(
        "role must be admin, analyst, or farmer",
        400,
        "ValidationError",
      );
    result.role = body.role;
  }
  if (!partial || body.isActive !== undefined) {
    if (typeof body.isActive !== "boolean")
      throw new AppError("isActive must be a boolean", 400, "ValidationError");
    result.isActive = body.isActive;
  }
  if (body.password !== undefined) {
    if (
      typeof body.password !== "string" ||
      body.password.length < 8 ||
      body.password.length > 128
    )
      throw new AppError(
        "password must be between 8 and 128 characters",
        400,
        "ValidationError",
      );
    result.password = body.password;
  }
  return result;
}

const usersValidation = {
  list: (req, res, next) => {
    const page = req.query.page ? Number(req.query.page) : 1;
    const limit = req.query.limit ? Number(req.query.limit) : 20;
    if (
      !Number.isInteger(page) ||
      page < 1 ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100
    )
      return next(new AppError("Invalid pagination", 400, "ValidationError"));
    req.userQuery = {
      page,
      limit,
      search: req.query.search?.trim(),
      role: req.query.role,
      status: ["active", "inactive"].includes(req.query.status)
        ? req.query.status
        : undefined,
    };
    next();
  },
  create: (req, res, next) => {
    try {
      req.body = fields(req.body || {});
      if (!req.body.password)
        throw new AppError(
          "An initial password is required",
          400,
          "ValidationError",
        );
      next();
    } catch (error) {
      next(error);
    }
  },
  update: (req, res, next) => {
    try {
      req.body = fields(req.body || {}, true);
      next();
    } catch (error) {
      next(error);
    }
  },
};

module.exports = usersValidation;
