const express = require('express');
const adminController = require('./admin.controller');
const authMiddleware = require('../../middlewares/auth.middleware');
const requireRole = require('../../middlewares/role.middleware');

const router = express.Router();

router.get('/ping', authMiddleware, requireRole('admin'), adminController.ping);

module.exports = router;
