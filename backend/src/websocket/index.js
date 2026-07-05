const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../utils/constants');
const logger = require('../utils/logger');
const { handleConnection, handleDisconnect } = require('./handlers');
const { joinRoom, leaveRoom } = require('./rooms');

let io;

const initializeSocket = (server) => {
  io = new Server(server, {
    cors: {
      origin: process.env.FRONTEND_URL || 'http://localhost:3000',
      methods: ['GET', 'POST'],
      credentials: true
    },
    transports: ['websocket', 'polling'],
    pingTimeout: 60000,
    pingInterval: 25000
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth.token;
    if (token) {
      jwt.verify(token, JWT_SECRET, (err, decoded) => {
        if (err) {
          return next(new Error('Authentication error'));
        }
        socket.user = decoded;
      });
    }
    next();
  });

  io.on('connection', (socket) => {
    logger.info(`Client connected: ${socket.id}`);
    handleConnection(socket, io);
    
    socket.on('subscribe', (filters) => {
      joinRoom(socket, filters);
      socket.emit('subscribed', filters);
    });

    socket.on('unsubscribe', (filters) => {
      leaveRoom(socket, filters);
    });

    socket.on('disconnect', () => {
      handleDisconnect(socket);
      logger.info(`Client disconnected: ${socket.id}`);
    });

    socket.on('error', (error) => {
      logger.error(`Socket error for ${socket.id}:`, error);
    });
  });

  return io;
};

const getIO = () => {
  if (!io) {
    throw new Error('Socket.io not initialized');
  }
  return io;
};

const emitEvent = (event, data) => {
  if (io) {
    io.emit(event, data);
  }
};

const emitToRoom = (room, event, data) => {
  if (io) {
    io.to(room).emit(event, data);
  }
};

module.exports = {
  initializeSocket,
  getIO,
  emitEvent,
  emitToRoom
};
