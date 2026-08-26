const jwt = require('jsonwebtoken');
const { env } = require('../config/env');

/**
 * Socket.IO middleware — authenticates the JWT from the handshake.
 * Sets socket.user = { _id, role, email } on success.
 * Rejects unauthorized connections before 'connection' fires.
 */
const socketAuth = (socket, next) => {
  const token = socket.handshake.auth?.token;
  if (!token) {
    return next(new Error('Authentication required'));
  }

  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET);
    socket.user = payload; // Never trust userId from event payloads
    next();
  } catch (err) {
    next(new Error('Invalid or expired token'));
  }
};

module.exports = socketAuth;
