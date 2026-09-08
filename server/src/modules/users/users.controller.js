const usersService = require("./users.service");

const usersController = {
  list: async (req, res) =>
    res.json({
      success: true,
      data: await usersService.list(req.userQuery),
      error: null,
      message: "Users fetched",
    }),
  create: async (req, res) =>
    res
      .status(201)
      .json({
        success: true,
        data: await usersService.create(req.body),
        error: null,
        message: "User created",
      }),
  update: async (req, res) =>
    res.json({
      success: true,
      data: await usersService.update(req.params.id, req.body, req.user.id),
      error: null,
      message: "User updated",
    }),
  remove: async (req, res) => {
    await usersService.remove(req.params.id, req.user.id);
    res.json({
      success: true,
      data: null,
      error: null,
      message: "User deleted",
    });
  },
};

module.exports = usersController;
