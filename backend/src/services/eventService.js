const { v4: uuidv4 } = require('uuid');
const db = require('../config/database');
const cacheService = require('./cacheService');
const logger = require('../utils/logger');

class EventService {
  async getAll({ page = 1, limit = 50, type, severity, source, country } = {}) {
    const cacheKey = `events:${page}:${limit}:${type}:${severity}:${source}:${country}`;
    const cached = await cacheService.get(cacheKey);
    if (cached) return cached;

    const offset = (page - 1) * limit;
    let query = 'SELECT * FROM cyber_events WHERE 1=1';
    const params = [];
    let paramIndex = 1;

    if (type) {
      query += ` AND event_type = $${paramIndex}`;
      params.push(type);
      paramIndex++;
    }
    if (severity) {
      query += ` AND severity = $${paramIndex}`;
      params.push(severity);
      paramIndex++;
    }
    if (source) {
      query += ` AND source_name = $${paramIndex}`;
      params.push(source);
      paramIndex++;
    }
    if (country) {
      query += ` AND country_code = $${paramIndex}`;
      params.push(country);
      paramIndex++;
    }

    query += ` ORDER BY timestamp DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    params.push(limit, offset);

    const result = await db.query(query, params);
    const countResult = await db.query('SELECT COUNT(*) FROM cyber_events');

    const response = {
      events: result.rows,
      total: parseInt(countResult.rows[0].count),
      page,
      limit
    };

    await cacheService.set(cacheKey, response, 60);
    return response;
  }

  async getById(id) {
    const cached = await cacheService.get(`event:${id}`);
    if (cached) return cached;

    const result = await db.query('SELECT * FROM cyber_events WHERE event_id = $1', [id]);
    if (result.rows.length > 0) {
      await cacheService.set(`event:${id}`, result.rows[0], 300);
    }
    return result.rows[0];
  }

  async create(eventData) {
    const event = {
      event_id: uuidv4(),
      ...eventData,
      timestamp: eventData.timestamp || new Date(),
      created_at: new Date()
    };

    const query = `
      INSERT INTO cyber_events 
      (event_id, event_type, severity, title, description, source_id, source_name, 
       timestamp, country_code, asn, ip_address, latitude, longitude, metadata, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
      RETURNING *
    `;

    const result = await db.query(query, [
      event.event_id, event.event_type, event.severity, event.title, event.description,
      event.source_id, event.source_name, event.timestamp, event.country_code, event.asn,
      event.ip_address, event.latitude, event.longitude, JSON.stringify(event.metadata || {}), event.created_at
    ]);

    await cacheService.invalidatePattern('events:*');
    return result.rows[0];
  }

  async update(id, eventData) {
    const updates = [];
    const params = [];
    let paramIndex = 1;

    Object.entries(eventData).forEach(([key, value]) => {
      if (value !== undefined) {
        updates.push(`${key} = $${paramIndex}`);
        params.push(key === 'metadata' ? JSON.stringify(value) : value);
        paramIndex++;
      }
    });

    if (updates.length === 0) return null;

    params.push(id);
    const query = `UPDATE cyber_events SET ${updates.join(', ')}, updated_at = NOW() WHERE event_id = $${paramIndex} RETURNING *`;
    
    const result = await db.query(query, params);
    await cacheService.invalidatePattern('events:*');
    await cacheService.del(`event:${id}`);
    return result.rows[0];
  }

  async delete(id) {
    await db.query('DELETE FROM cyber_events WHERE event_id = $1', [id]);
    await cacheService.invalidatePattern('events:*');
    await cacheService.del(`event:${id}`);
  }

  async getByType(type, options = {}) {
    const { page = 1, limit = 50 } = options;
    const result = await db.query(
      'SELECT * FROM cyber_events WHERE event_type = $1 ORDER BY timestamp DESC LIMIT $2 OFFSET $3',
      [type, limit, (page - 1) * limit]
    );
    return result.rows;
  }

  async getBySeverity(severity, options = {}) {
    const { page = 1, limit = 50 } = options;
    const result = await db.query(
      'SELECT * FROM cyber_events WHERE severity = $1 ORDER BY timestamp DESC LIMIT $2 OFFSET $3',
      [severity, limit, (page - 1) * limit]
    );
    return result.rows;
  }

  async getByCountry(countryCode, options = {}) {
    const { page = 1, limit = 50 } = options;
    const result = await db.query(
      'SELECT * FROM cyber_events WHERE country_code = $1 ORDER BY timestamp DESC LIMIT $2 OFFSET $3',
      [countryCode, limit, (page - 1) * limit]
    );
    return result.rows;
  }

  async getBySource(sourceId, options = {}) {
    const { page = 1, limit = 50 } = options;
    const result = await db.query(
      'SELECT * FROM cyber_events WHERE source_id = $1 ORDER BY timestamp DESC LIMIT $2 OFFSET $3',
      [sourceId, limit, (page - 1) * limit]
    );
    return result.rows;
  }

  async getByTimeRange(start, end, options = {}) {
    const { page = 1, limit = 50 } = options;
    const result = await db.query(
      'SELECT * FROM cyber_events WHERE timestamp BETWEEN $1 AND $2 ORDER BY timestamp DESC LIMIT $3 OFFSET $4',
      [start, end, limit, (page - 1) * limit]
    );
    return result.rows;
  }
}

module.exports = new EventService();
