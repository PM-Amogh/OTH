const analyticsService = require('../../services/analyticsService');
const logger = require('../../utils/logger');

const getSummary = async (req, res, next) => {
  try {
    const summary = await analyticsService.getSummary();
    res.json(summary);
  } catch (error) {
    logger.error('Error fetching summary:', error);
    next(error);
  }
};

const getTrends = async (req, res, next) => {
  try {
    const { period = '24h' } = req.query;
    const trends = await analyticsService.getTrends(period);
    res.json(trends);
  } catch (error) {
    next(error);
  }
};

const getTopSources = async (req, res, next) => {
  try {
    const { limit = 10 } = req.query;
    const sources = await analyticsService.getTopSources(parseInt(limit));
    res.json(sources);
  } catch (error) {
    next(error);
  }
};

const getTopCountries = async (req, res, next) => {
  try {
    const { limit = 10 } = req.query;
    const countries = await analyticsService.getTopCountries(parseInt(limit));
    res.json(countries);
  } catch (error) {
    next(error);
  }
};

const getSeverityDistribution = async (req, res, next) => {
  try {
    const distribution = await analyticsService.getSeverityDistribution();
    res.json(distribution);
  } catch (error) {
    next(error);
  }
};

const getEventTypes = async (req, res, next) => {
  try {
    const types = await analyticsService.getEventTypes();
    res.json(types);
  } catch (error) {
    next(error);
  }
};

const getTimeline = async (req, res, next) => {
  try {
    const { period = '24h', interval = '1h' } = req.query;
    const timeline = await analyticsService.getTimeline(period, interval);
    res.json(timeline);
  } catch (error) {
    next(error);
  }
};

const getCorrelations = async (req, res, next) => {
  try {
    const correlations = await analyticsService.getCorrelations();
    res.json(correlations);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getSummary,
  getTrends,
  getTopSources,
  getTopCountries,
  getSeverityDistribution,
  getEventTypes,
  getTimeline,
  getCorrelations
};
