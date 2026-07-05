const db = require('../config/database');
const cacheService = require('./cacheService');
const logger = require('../utils/logger');

class AnalyticsService {
  async getSummary() {
    const cacheKey = 'analytics:summary';
    const cached = await cacheService.get(cacheKey);
    if (cached) return cached;

    const totalEvents = await db.query('SELECT COUNT(*) FROM cyber_events');
    const last24h = await db.query(
      "SELECT COUNT(*) FROM cyber_events WHERE timestamp > NOW() - INTERVAL '24 hours'"
    );
    const last1h = await db.query(
      "SELECT COUNT(*) FROM cyber_events WHERE timestamp > NOW() - INTERVAL '1 hour'"
    );
    const criticalCount = await db.query(
      "SELECT COUNT(*) FROM cyber_events WHERE severity = 'critical'"
    );
    const activeAlerts = await db.query(
      "SELECT COUNT(*) FROM alerts WHERE status = 'pending'"
    );

    const summary = {
      total_events: parseInt(totalEvents.rows[0].count),
      events_24h: parseInt(last24h.rows[0].count),
      events_1h: parseInt(last1h.rows[0].count),
      critical_events: parseInt(criticalCount.rows[0].count),
      active_alerts: parseInt(activeAlerts.rows[0].count),
      timestamp: new Date().toISOString()
    };

    await cacheService.set(cacheKey, summary, 60);
    return summary;
  }

  async getTrends(period = '24h') {
    const cacheKey = `analytics:trends:${period}`;
    const cached = await cacheService.get(cacheKey);
    if (cached) return cached;

    let interval = "INTERVAL '1 hour'";
    if (period === '7d') interval = "INTERVAL '6 hours'";
    if (period === '30d') interval = "INTERVAL '1 day'";

    const query = `
      SELECT 
        date_trunc('hour', timestamp) as period,
        COUNT(*) as count,
        severity
      FROM cyber_events
      WHERE timestamp > NOW() - ${interval}
      GROUP BY period, severity
      ORDER BY period
    `;

    const result = await db.query(query);
    await cacheService.set(cacheKey, result.rows, 300);
    return result.rows;
  }

  async getTopSources(limit = 10) {
    const cacheKey = `analytics:top_sources:${limit}`;
    const cached = await cacheService.get(cacheKey);
    if (cached) return cached;

    const result = await db.query(`
      SELECT source_name, COUNT(*) as event_count
      FROM cyber_events
      WHERE source_name IS NOT NULL
      GROUP BY source_name
      ORDER BY event_count DESC
      LIMIT $1
    `, [limit]);

    await cacheService.set(cacheKey, result.rows, 300);
    return result.rows;
  }

  async getTopCountries(limit = 10) {
    const cacheKey = `analytics:top_countries:${limit}`;
    const cached = await cacheService.get(cacheKey);
    if (cached) return cached;

    const result = await db.query(`
      SELECT country_code, COUNT(*) as event_count
      FROM cyber_events
      WHERE country_code IS NOT NULL
      GROUP BY country_code
      ORDER BY event_count DESC
      LIMIT $1
    `, [limit]);

    await cacheService.set(cacheKey, result.rows, 300);
    return result.rows;
  }

  async getSeverityDistribution() {
    const cacheKey = 'analytics:severity_distribution';
    const cached = await cacheService.get(cacheKey);
    if (cached) return cached;

    const result = await db.query(`
      SELECT severity, COUNT(*) as count
      FROM cyber_events
      GROUP BY severity
      ORDER BY 
        CASE severity 
          WHEN 'critical' THEN 1 
          WHEN 'high' THEN 2 
          WHEN 'medium' THEN 3 
          WHEN 'low' THEN 4 
        END
    `);

    const distribution = result.rows.reduce((acc, row) => {
      acc[row.severity] = parseInt(row.count);
      return acc;
    }, {});

    await cacheService.set(cacheKey, distribution, 120);
    return distribution;
  }

  async getEventTypes() {
    const cacheKey = 'analytics:event_types';
    const cached = await cacheService.get(cacheKey);
    if (cached) return cached;

    const result = await db.query(`
      SELECT event_type, COUNT(*) as count
      FROM cyber_events
      GROUP BY event_type
      ORDER BY count DESC
    `);

    await cacheService.set(cacheKey, result.rows, 300);
    return result.rows;
  }

  async getTimeline(period = '24h', interval = '1h') {
    const cacheKey = `analytics:timeline:${period}:${interval}`;
    const cached = await cacheService.get(cacheKey);
    if (cached) return cached;

    let intervalStr = "INTERVAL '1 hour'";
    if (period === '7d') intervalStr = "INTERVAL '6 hours'";
    if (period === '30d') intervalStr = "INTERVAL '1 day'";

    const result = await db.query(`
      SELECT 
        date_trunc('hour', timestamp) as timestamp,
        COUNT(*) as event_count
      FROM cyber_events
      WHERE timestamp > NOW() - ${intervalStr}
      GROUP BY date_trunc('hour', timestamp)
      ORDER BY timestamp
    `);

    await cacheService.set(cacheKey, result.rows, 120);
    return result.rows;
  }

  async getCorrelations() {
    const cacheKey = 'analytics:correlations';
    const cached = await cacheService.get(cacheKey);
    if (cached) return cached;

    const result = await db.query(`
      SELECT 
        c1.event_type as type1,
        c2.event_type as type2,
        COUNT(*) as correlation_count
      FROM cyber_events c1
      JOIN cyber_events c2 ON 
        c1.country_code = c2.country_code AND
        c1.timestamp > c2.timestamp AND
        c1.timestamp < c2.timestamp + INTERVAL '1 hour'
      WHERE c1.event_type != c2.event_type
      GROUP BY c1.event_type, c2.event_type
      HAVING COUNT(*) > 5
      ORDER BY correlation_count DESC
      LIMIT 20
    `);

    await cacheService.set(cacheKey, result.rows, 600);
    return result.rows;
  }
}

module.exports = new AnalyticsService();
