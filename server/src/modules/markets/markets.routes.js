const express = require('express');
const authMiddleware = require('../../middlewares/auth.middleware');
const requireRole = require('../../middlewares/role.middleware');
const marketsController = require('./markets.controller');
const marketsValidation = require('./markets.validation');

const router = express.Router();

router.get('/', marketsValidation.validateListQuery, marketsController.list);
router.get('/:id', marketsValidation.validateIdParam, marketsController.getById);

router.post(
  '/',
  authMiddleware,
  requireRole('admin'),
  marketsValidation.validateCreate,
  marketsController.create
);
router.put(
  '/:id',
  authMiddleware,
  requireRole('admin'),
  marketsValidation.validateIdParam,
  marketsValidation.validateUpdate,
  marketsController.update
);
router.delete(
  '/:id',
  authMiddleware,
  requireRole('admin'),
  marketsValidation.validateIdParam,
  marketsController.remove
);

module.exports = router;
