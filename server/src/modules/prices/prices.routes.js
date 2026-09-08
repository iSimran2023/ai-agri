const express = require('express');
const multer = require('multer');
const authMiddleware = require('../../middlewares/auth.middleware');
const requireRole = require('../../middlewares/role.middleware');
const pricesController = require('./prices.controller');
const pricesValidation = require('./prices.validation');

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

const router = express.Router();

router.get('/', pricesValidation.validateListQuery, pricesController.list);

router.post(
  '/',
  authMiddleware,
  requireRole('admin'),
  pricesValidation.validateCreate,
  pricesController.create
);
router.put(
  '/:id',
  authMiddleware,
  requireRole('admin'),
  pricesValidation.validateIdParam,
  pricesValidation.validateUpdate,
  pricesController.update
);
router.delete(
  '/:id',
  authMiddleware,
  requireRole('admin'),
  pricesValidation.validateIdParam,
  pricesController.remove
);
router.post(
  '/upload-csv',
  authMiddleware,
  requireRole('admin'),
  upload.single('file'),
  pricesValidation.validateCsvUpload,
  pricesController.uploadCsv
);

module.exports = router;
