const socketAuth = require('./auth.socket');
const chatHandler = require('./chat.socket');
const presenceHandler = require('./presence.socket');
const { env } = require('../config/env');

const initSockets = (io) => {
  // Apply auth middleware to every connection
  io.use(socketAuth);

  io.on('connection', (socket) => {
    console.log(`[WS] connected: ${socket.user?.email} (${socket.id})`);

    // Register handlers
    presenceHandler(io, socket);
    chatHandler(io, socket);

    socket.on('error', (err) => {
      console.error('[WS] socket error:', err.message);
    });
  });
};

module.exports = initSockets;
