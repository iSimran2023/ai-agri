const express = require("express");
const authMiddleware = require("../../middlewares/auth.middleware");
const requireRole = require("../../middlewares/role.middleware");
const usersController = require("./users.controller");
const usersValidation = require("./users.validation");
const router = express.Router();

router.use(authMiddleware, requireRole("admin"));
router.get("/", usersValidation.list, usersController.list);
router.post("/", usersValidation.create, usersController.create);
router.put("/:id", usersValidation.update, usersController.update);
router.delete("/:id", usersController.remove);

module.exports = router;
