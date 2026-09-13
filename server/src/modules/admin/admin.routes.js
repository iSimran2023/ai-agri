const express = require('express');
const authMiddleware = require('../../middlewares/auth.middleware');
const requireRole = require('../../middlewares/role.middleware');
const adminController = require('./admin.controller');
const adminValidation = require('./admin.validation');

const router = express.Router();

router.use(authMiddleware, requireRole('admin'));

// Model evaluation / selection visibility — proxies the ML service's admin
// view so the browser never talks to FastAPI directly.
router.get('/models', adminController.modelStatus);

// Manual "Train Models" operation — the controlled retraining workflow.
// No scheduler triggers this; an admin does, from the dashboard.
router.post('/train', adminValidation.validateTrain, adminController.trainModels);
router.get('/training-runs', adminController.trainingRuns);

module.exports = router;
