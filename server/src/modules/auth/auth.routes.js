const express = require('express');
const authController = require('./auth.controller');
const authValidation = require('./auth.validation');

const router = express.Router();

router.post('/login', authValidation.validateLogin, authController.login);

module.exports = router;
