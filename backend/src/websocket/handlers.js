const logger = require('../utils/logger');
const db = require('../config/database');

const handleConnection = async (socket, io) => {
  socket.join('all-events');
  
  try {
    const recentEvents = await db.query(`
      SELECT * FROM cyber_events 
      WHERE timestamp > NOW() - INTERVAL '1 hour'
      ORDER BY timestamp DESC 
      LIMIT 50
    `);
    socket.emit('initial-events', recentEvents.rows);
    
    const stats = await db.query(`
      SELECT 
        COUNT(*) as total,
        COUNT(*) FILTER (WHERE timestamp > NOW() - INTERVAL '1 hour') as last_hour,
        COUNT(*) FILTER (WHERE severity = 'critical') as critical
      FROM cyber_events
    `);
    socket.emit('stats', stats.rows[0]);
  } catch (error) {
    logger.error('Error sending initial data:', error);
  }

  socket.emit('connected', { socketId: socket.id, timestamp: new Date().toISOString() });
};

const handleDisconnect = (socket) => {
  logger.info(`Socket ${socket.id} disconnected`);
};

const handleSubscribe = async (socket, filters) => {
  try {
    if (filters.eventTypes) {
      filters.eventTypes.forEach(type => {
        socket.join(`type:${type}`);
      });
    }
    
    if (filters.severity) {
      filters.severity.forEach(sev => {
        socket.join(`severity:${sev}`);
      });
    }
    
    if (filters.country) {
      socket.join(`country:${filters.country}`);
    }
    
    if (filters.source) {
      socket.join(`source:${filters.source}`);
    }

    logger.info(`Socket ${socket.id} subscribed to:`, filters);
    return { success: true, filters };
  } catch (error) {
    logger.error('Subscription error:', error);
    return { success: false, error: error.message };
  }
};

const handleUnsubscribe = (socket, filters) => {
  try {
    if (filters.eventTypes) {
      filters.eventTypes.forEach(type => {
        socket.leave(`type:${type}`);
      });
    }
    
    if (filters.severity) {
      filters.severity.forEach(sev => {
        socket.leave(`severity:${sev}`);
      });
    }
    
    if (filters.country) {
      socket.leave(`country:${filters.country}`);
    }

    logger.info(`Socket ${socket.id} unsubscribed from:`, filters);
    return { success: true };
  } catch (error) {
    logger.error('Unsubscribe error:', error);
    return { success: false, error: error.message };
  }
};

module.exports = {
  handleConnection,
  handleDisconnect,
  handleSubscribe,
  handleUnsubscribe
};
