const express = require('express');
const authMiddleware = require('../../middlewares/auth.middleware');
const requireRole = require('../../middlewares/role.middleware');
const cropsController = require('./crops.controller');
const cropsValidation = require('./crops.validation');

const router = express.Router();

router.get('/', cropsValidation.validateListQuery, cropsController.list);
router.get('/:id', cropsValidation.validateIdParam, cropsController.getById);

router.post(
  '/',
  authMiddleware,
  requireRole('admin'),
  cropsValidation.validateCreate,
  cropsController.create
);
router.put(
  '/:id',
  authMiddleware,
  requireRole('admin'),
  cropsValidation.validateIdParam,
  cropsValidation.validateUpdate,
  cropsController.update
);
router.delete(
  '/:id',
  authMiddleware,
  requireRole('admin'),
  cropsValidation.validateIdParam,
  cropsController.remove
);

module.exports = router;
