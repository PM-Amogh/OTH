const express = require('express');
const router = express.Router();
const analyticsController = require('../controllers/analyticsController');

router.get('/summary', analyticsController.getSummary);
router.get('/trends', analyticsController.getTrends);
router.get('/top-sources', analyticsController.getTopSources);
router.get('/top-countries', analyticsController.getTopCountries);
router.get('/severity-distribution', analyticsController.getSeverityDistribution);
router.get('/event-types', analyticsController.getEventTypes);
router.get('/timeline', analyticsController.getTimeline);
router.get('/correlations', analyticsController.getCorrelations);

module.exports = router;
