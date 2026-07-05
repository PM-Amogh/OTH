const eventService = require('../../services/eventService');
const logger = require('../../utils/logger');

const getAll = async (req, res, next) => {
  try {
    const { page = 1, limit = 50, type, severity, source, country } = req.query;
    const events = await eventService.getAll({ page, limit, type, severity, source, country });
    res.json(events);
  } catch (error) {
    logger.error('Error fetching events:', error);
    next(error);
  }
};

const getById = async (req, res, next) => {
  try {
    const event = await eventService.getById(req.params.id);
    if (!event) {
      return res.status(404).json({ error: 'Event not found' });
    }
    res.json(event);
  } catch (error) {
    logger.error('Error fetching event:', error);
    next(error);
  }
};

const create = async (req, res, next) => {
  try {
    const event = await eventService.create(req.body);
    req.io?.emit('new-event', event);
    res.status(201).json(event);
  } catch (error) {
    logger.error('Error creating event:', error);
    next(error);
  }
};

const update = async (req, res, next) => {
  try {
    const event = await eventService.update(req.params.id, req.body);
    if (!event) {
      return res.status(404).json({ error: 'Event not found' });
    }
    res.json(event);
  } catch (error) {
    logger.error('Error updating event:', error);
    next(error);
  }
};

const deleteEvent = async (req, res, next) => {
  try {
    await eventService.delete(req.params.id);
    res.status(204).send();
  } catch (error) {
    logger.error('Error deleting event:', error);
    next(error);
  }
};

const getByType = async (req, res, next) => {
  try {
    const events = await eventService.getByType(req.params.type, req.query);
    res.json(events);
  } catch (error) {
    next(error);
  }
};

const getBySeverity = async (req, res, next) => {
  try {
    const events = await eventService.getBySeverity(req.params.severity, req.query);
    res.json(events);
  } catch (error) {
    next(error);
  }
};

const getByCountry = async (req, res, next) => {
  try {
    const events = await eventService.getByCountry(req.params.countryCode, req.query);
    res.json(events);
  } catch (error) {
    next(error);
  }
};

const getBySource = async (req, res, next) => {
  try {
    const events = await eventService.getBySource(req.params.sourceId, req.query);
    res.json(events);
  } catch (error) {
    next(error);
  }
};

const getByTimeRange = async (req, res, next) => {
  try {
    const { start, end } = req.params;
    const events = await eventService.getByTimeRange(start, end, req.query);
    res.json(events);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAll,
  getById,
  create,
  update,
  delete: deleteEvent,
  getByType,
  getBySeverity,
  getByCountry,
  getBySource,
  getByTimeRange
};
