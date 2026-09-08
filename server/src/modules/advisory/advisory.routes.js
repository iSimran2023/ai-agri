const express = require('express');
const authMiddleware = require('../../middlewares/auth.middleware');
const predictionsValidation = require('../predictions/predictions.validation');
const advisoryController = require('./advisory.controller');

const router = express.Router();

// Same input as a prediction — advisory is that forecast plus a decision,
// so it reuses the prediction validator rather than cloning it.
router.post('/', authMiddleware, predictionsValidation.validatePredict, advisoryController.advise);

module.exports = router;
