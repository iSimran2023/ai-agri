const express = require('express');
const authRoutes = require('../modules/auth/auth.routes');
const usersRoutes = require('../modules/users/users.routes');
const cropsRoutes = require('../modules/crops/crops.routes');
const marketsRoutes = require('../modules/markets/markets.routes');
const pricesRoutes = require('../modules/prices/prices.routes');
const predictionsRoutes = require('../modules/predictions/predictions.routes');
const advisoryRoutes = require('../modules/advisory/advisory.routes');
const adminRoutes = require('../modules/admin/admin.routes');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/users', usersRoutes);
router.use('/crops', cropsRoutes);
router.use('/markets', marketsRoutes);
router.use('/prices', pricesRoutes);
router.use('/predictions', predictionsRoutes);
router.use('/advisory', advisoryRoutes);
router.use('/admin', adminRoutes);

module.exports = router;
