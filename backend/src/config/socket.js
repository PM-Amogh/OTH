const socketIO = require('socket.io');

const socketConfig = {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    methods: ['GET', 'POST'],
    credentials: true
  },
  transports: ['websocket', 'polling'],
  pingTimeout: 60000,
  pingInterval: 25000,
  connectTimeout: 10000,
  maxHttpBufferSize: 1e8,
  allowEIO3: true,
  perMessageDeflate: {
    threshold: 1024
  }
};

const initializeIO = (server) => {
  const io = socketIO(server, socketConfig);
  
  io.on('connection', (socket) => {
    console.log(`New client connected: ${socket.id}`);
    
    socket.on('disconnect', () => {
      console.log(`Client disconnected: ${socket.id}`);
    });
  });
  
  return io;
};

module.exports = {
  socketConfig,
  initializeIO
};
