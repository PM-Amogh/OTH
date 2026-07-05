const db = require('../../config/database');
const logger = require('../../utils/logger');

const getAll = async (req, res, next) => {
  try {
    const { page = 1, limit = 50, status } = req.query;
    const offset = (page - 1) * limit;
    
    let query = 'SELECT * FROM alerts';
    let params = [limit, offset];
    
    if (status) {
      query += ' WHERE status = $3';
      params.push(status);
    }
    
    query += ' ORDER BY created_at DESC LIMIT $1 OFFSET $2';
    
    const result = await db.query(query, params);
    const countResult = await db.query('SELECT COUNT(*) FROM alerts');
    
    res.json({
      alerts: result.rows,
      total: parseInt(countResult.rows[0].count),
      page: parseInt(page),
      limit: parseInt(limit)
    });
  } catch (error) {
    logger.error('Error fetching alerts:', error);
    next(error);
  }
};

const getById = async (req, res, next) => {
  try {
    const result = await db.query('SELECT * FROM alerts WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Alert not found' });
    }
    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
};

const create = async (req, res, next) => {
  try {
    const { event_id, alert_type, severity, message, rule_id } = req.body;
    const result = await db.query(
      'INSERT INTO alerts (event_id, alert_type, severity, message, rule_id) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [event_id, alert_type, severity, message, rule_id]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    logger.error('Error creating alert:', error);
    next(error);
  }
};

const update = async (req, res, next) => {
  try {
    const { alert_type, severity, message, status } = req.body;
    const result = await db.query(
      'UPDATE alerts SET alert_type = $1, severity = $2, message = $3, status = $4, updated_at = NOW() WHERE id = $5 RETURNING *',
      [alert_type, severity, message, status, req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Alert not found' });
    }
    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
};

const deleteAlert = async (req, res, next) => {
  try {
    await db.query('DELETE FROM alerts WHERE id = $1', [req.params.id]);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
};

const acknowledge = async (req, res, next) => {
  try {
    const { acknowledged_by } = req.body;
    const result = await db.query(
      'UPDATE alerts SET status = $1, acknowledged_by = $2, acknowledged_at = NOW() WHERE id = $3 RETURNING *',
      ['acknowledged', acknowledged_by, req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Alert not found' });
    }
    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
};

const resolve = async (req, res, next) => {
  try {
    const result = await db.query(
      'UPDATE alerts SET status = $1, resolved_at = NOW() WHERE id = $2 RETURNING *',
      ['resolved', req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Alert not found' });
    }
    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
};

const getPending = async (req, res, next) => {
  try {
    const result = await db.query(
      "SELECT * FROM alerts WHERE status = 'pending' ORDER BY created_at DESC"
    );
    res.json(result.rows);
  } catch (error) {
    next(error);
  }
};

const getAcknowledged = async (req, res, next) => {
  try {
    const result = await db.query(
      "SELECT * FROM alerts WHERE status = 'acknowledged' ORDER BY acknowledged_at DESC"
    );
    res.json(result.rows);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAll, getById, create, update, delete: deleteAlert,
  acknowledge, resolve, getPending, getAcknowledged
};
