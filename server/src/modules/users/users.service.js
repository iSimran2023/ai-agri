const AppError = require("../../utils/AppError");
const passwordUtil = require("../../utils/password.util");
const usersRepository = require("./users.repository");

const usersService = {
  list: async (query) => {
    const result = await usersRepository.list(query);
    return {
      ...result,
      page: query.page,
      limit: query.limit,
      totalPages: Math.max(Math.ceil(result.total / query.limit), 1),
    };
  },
  create: async ({ fullName, email, role, password, isActive }) => {
    if (!password)
      throw new AppError(
        "An initial password is required",
        400,
        "ValidationError",
      );
    try {
      return await usersRepository.create({
        fullName,
        email,
        role,
        passwordHash: await passwordUtil.hash(password),
        isActive,
      });
    } catch (error) {
      if (error.code === "23505")
        throw new AppError(
          "A user with this email already exists",
          409,
          "Conflict",
        );
      if (error.code === "23503")
        throw new AppError(
          "The selected role does not exist",
          400,
          "ValidationError",
        );
      throw error;
    }
  },
  update: async (id, data, requesterId) => {
    if (String(id) === String(requesterId) && data.isActive === false)
      throw new AppError(
        "You cannot deactivate your own account",
        400,
        "ValidationError",
      );
    const passwordHash = data.password
      ? await passwordUtil.hash(data.password)
      : undefined;
    try {
      const user = await usersRepository.update(id, { ...data, passwordHash });
      if (!user) throw new AppError("User not found", 404, "NotFound");
      return user;
    } catch (error) {
      if (error.code === "23505")
        throw new AppError(
          "A user with this email already exists",
          409,
          "Conflict",
        );
      throw error;
    }
  },
  remove: async (id, requesterId) => {
    if (String(id) === String(requesterId))
      throw new AppError(
        "You cannot delete your own account",
        400,
        "ValidationError",
      );
    if (!(await usersRepository.softDelete(id)))
      throw new AppError("User not found", 404, "NotFound");
  },
};

module.exports = usersService;
