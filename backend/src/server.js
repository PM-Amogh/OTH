const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

process.env.KAFKAJS_NO_PARTITIONER_WARNING = '1';

const logger = require('./utils/logger');
const db = require('./config/database');
const { redis } = require('./config/redis');
const kafka = require('./config/kafka');

const eventRoutes = require('./api/routes/events');
const sourceRoutes = require('./api/routes/sources');
const analyticsRoutes = require('./api/routes/analytics');
const alertRoutes = require('./api/routes/alerts');
const { errorHandler } = require('./api/middleware/errorHandler');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
    cors: {
        origin: process.env.FRONTEND_URL || 'http://localhost:3000',
        methods: ['GET', 'POST'],
        credentials: true
    },
    transports: ['websocket', 'polling']
});

app.use(helmet({ contentSecurityPolicy: false }));
app.use(compression());
app.use(cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    message: 'Too many requests from this IP, please try again later.'
});
app.use('/api/', limiter);

app.use((req, res, next) => {
    req.db = db;
    req.redis = redis;
    req.io = io;
    next();
});

app.use('/api/events', eventRoutes);
app.use('/api/sources', sourceRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/alerts', alertRoutes);

app.get('/health', (req, res) => {
    res.json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        services: {
            database: db.isMock() ? 'mock' : 'connected',
            redis: 'connected',
            kafka: kafka.isConnected() ? 'connected' : 'disabled'
        }
    });
});

io.on('connection', (socket) => {
    logger.info(`New WebSocket connection: ${socket.id}`);
    
    socket.on('subscribe', async (filters) => {
        try {
            if (filters.eventTypes) {
                filters.eventTypes.forEach(type => socket.join(`type:${type}`));
            }
            if (filters.severity) {
                filters.severity.forEach(sev => socket.join(`severity:${sev}`));
            }
            if (filters.country) {
                socket.join(`country:${filters.country}`);
            }
            socket.join('all-events');
            
            const result = await db.query(
                `SELECT * FROM cyber_events 
                 WHERE timestamp > NOW() - INTERVAL '1 hour'
                 ORDER BY timestamp DESC 
                 LIMIT 50`
            );
            socket.emit('initial-events', result.rows);
            logger.info(`Socket ${socket.id} subscribed with filters:`, filters);
        } catch (error) {
            logger.error('Subscription error:', error);
            socket.emit('error', { message: 'Failed to subscribe to events' });
        }
    });
    
    socket.on('unsubscribe', (filters) => {
        if (filters.eventTypes) {
            filters.eventTypes.forEach(type => socket.leave(`type:${type}`));
        }
        logger.info(`Socket ${socket.id} unsubscribed`);
    });
    
    socket.on('disconnect', () => {
        logger.info(`WebSocket disconnected: ${socket.id}`);
    });
});

app.use(errorHandler);

const PORT = process.env.PORT || 5000;

async function startServer() {
    await db.initDb();
    await kafka.initKafka();
    
    server.listen(PORT, () => {
        logger.info(`Server running on port ${PORT}`);
    });
}

process.on('SIGTERM', async () => {
    logger.info('SIGTERM received, shutting down gracefully');
    await kafka.disconnectKafka();
    server.close(() => {
        logger.info('Server closed');
        process.exit(0);
    });
});

startServer().catch(err => {
    logger.error('Failed to start server:', err);
    process.exit(1);
});

module.exports = { app, server, io };
