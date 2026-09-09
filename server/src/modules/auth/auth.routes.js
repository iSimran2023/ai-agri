const express = require('express');
const authMiddleware = require('../../middlewares/auth.middleware');
const authController = require('./auth.controller');
const authValidation = require('./auth.validation');

const router = express.Router();

router.post('/login', authValidation.validateLogin, authController.login);
router.get('/me', authMiddleware, authController.me);
router.put('/change-password', authMiddleware, authValidation.validateChangePassword, authController.changePassword);

module.exports = router;
