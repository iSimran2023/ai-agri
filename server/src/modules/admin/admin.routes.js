const express = require('express');
const authMiddleware = require('../../middlewares/auth.middleware');
const requireRole = require('../../middlewares/role.middleware');
const adminController = require('./admin.controller');

const router = express.Router();

router.use(authMiddleware, requireRole('admin'));

// Model evaluation / selection visibility — proxies the ML service's admin
// view so the browser never talks to FastAPI directly.
router.get('/models', adminController.modelStatus);

module.exports = router;
