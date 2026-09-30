const express = require("express");
const authMiddleware = require("../../middlewares/auth.middleware");
const predictionsController = require("./predictions.controller");
const predictionsValidation = require("./predictions.validation");

const router = express.Router();

router.get("/models", authMiddleware, predictionsController.models);
router.get(
  "/history",
  authMiddleware,
  predictionsValidation.validateHistory,
  predictionsController.history,
);
router.post(
  "/",
  authMiddleware,
  predictionsValidation.validatePredict,
  predictionsController.predict,
);

module.exports = router;
