const db = require('../../config/database');
const logger = require('../../utils/logger');

const getAll = async (req, res, next) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;
    
    const result = await db.query(
      'SELECT * FROM sources ORDER BY name LIMIT $1 OFFSET $2',
      [limit, offset]
    );
    const countResult = await db.query('SELECT COUNT(*) FROM sources');
    
    res.json({
      sources: result.rows,
      total: parseInt(countResult.rows[0].count),
      page: parseInt(page),
      limit: parseInt(limit)
    });
  } catch (error) {
    logger.error('Error fetching sources:', error);
    next(error);
  }
};

const getById = async (req, res, next) => {
  try {
    const result = await db.query('SELECT * FROM sources WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Source not found' });
    }
    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
};

const create = async (req, res, next) => {
  try {
    const { name, type, config, enabled = true } = req.body;
    const result = await db.query(
      'INSERT INTO sources (name, type, config, enabled) VALUES ($1, $2, $3, $4) RETURNING *',
      [name, type, JSON.stringify(config), enabled]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    logger.error('Error creating source:', error);
    next(error);
  }
};

const update = async (req, res, next) => {
  try {
    const { name, type, config, enabled } = req.body;
    const result = await db.query(
      'UPDATE sources SET name = $1, type = $2, config = $3, enabled = $4, updated_at = NOW() WHERE id = $5 RETURNING *',
      [name, type, JSON.stringify(config), enabled, req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Source not found' });
    }
    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
};

const deleteSource = async (req, res, next) => {
  try {
    await db.query('DELETE FROM sources WHERE id = $1', [req.params.id]);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
};

const getEvents = async (req, res, next) => {
  try {
    const { page = 1, limit = 50 } = req.query;
    const offset = (page - 1) * limit;
    
    const result = await db.query(
      'SELECT * FROM cyber_events WHERE source_id = $1 ORDER BY timestamp DESC LIMIT $2 OFFSET $3',
      [req.params.id, limit, offset]
    );
    res.json(result.rows);
  } catch (error) {
    next(error);
  }
};

const getStatus = async (req, res, next) => {
  try {
    const result = await db.query(
      'SELECT enabled, last_collection, event_count FROM sources WHERE id = $1',
      [req.params.id]
    );
    res.json(result.rows[0] || { enabled: false });
  } catch (error) {
    next(error);
  }
};

module.exports = { getAll, getById, create, update, delete: deleteSource, getEvents, getStatus };
