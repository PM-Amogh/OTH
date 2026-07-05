const express = require('express');
const router = express.Router();

const eventsRouter = require('./events');
const sourcesRouter = require('./sources');
const analyticsRouter = require('./analytics');
const alertsRouter = require('./alerts');
const authRouter = require('./auth');

router.use('/events', eventsRouter);
router.use('/sources', sourcesRouter);
router.use('/analytics', analyticsRouter);
router.use('/alerts', alertsRouter);
router.use('/auth', authRouter);

router.get('/', (req, res) => {
  res.json({ 
    name: 'OverTheHorizon API', 
    version: '1.0.0',
    endpoints: {
      events: '/api/events',
      sources: '/api/sources',
      analytics: '/api/analytics',
      alerts: '/api/alerts',
      auth: '/api/auth'
    }
  });
});

module.exports = router;
