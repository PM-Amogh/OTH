const logger = require('../utils/logger');

const joinRoom = (socket, filters) => {
  socket.join('all-events');

  if (filters.eventTypes && Array.isArray(filters.eventTypes)) {
    filters.eventTypes.forEach(type => {
      socket.join(`type:${type}`);
    });
  }

  if (filters.severity && Array.isArray(filters.severity)) {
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

  if (filters.asn) {
    socket.join(`asn:${filters.asn}`);
  }

  logger.info(`Socket ${socket.id} joined rooms for filters:`, filters);
};

const leaveRoom = (socket, filters) => {
  if (filters.eventTypes && Array.isArray(filters.eventTypes)) {
    filters.eventTypes.forEach(type => {
      socket.leave(`type:${type}`);
    });
  }

  if (filters.severity && Array.isArray(filters.severity)) {
    filters.severity.forEach(sev => {
      socket.leave(`severity:${sev}`);
    });
  }

  if (filters.country) {
    socket.leave(`country:${filters.country}`);
  }

  if (filters.source) {
    socket.leave(`source:${filters.source}`);
  }

  logger.info(`Socket ${socket.id} left rooms for filters:`, filters);
};

const getRoomClients = (io, room) => {
  const room = io.sockets.adapter.rooms.get(room);
  return room ? Array.from(room) : [];
};

const getClientRooms = (socket) => {
  return Array.from(socket.rooms);
};

module.exports = {
  joinRoom,
  leaveRoom,
  getRoomClients,
  getClientRooms
};
