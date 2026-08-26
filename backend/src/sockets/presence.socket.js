const User = require('../models/User');

// Track offline timeouts to debounce user offline status on refresh/temporary disconnects
const offlineTimeouts = new Map();

/**
 * Presence handler — manages isOnline status and broadcasts presence events.
 */
const presenceHandler = (io, socket) => {
  const userId = socket.user._id.toString();

  // Cancel any pending offline broadcast since the user is reconnecting
  if (offlineTimeouts.has(userId)) {
    clearTimeout(offlineTimeouts.get(userId));
    offlineTimeouts.delete(userId);
  }

  // Check how many tabs/sockets this user already has connected
  const userRoom = io.sockets.adapter.rooms.get(`user:${userId}`);
  const numConnections = userRoom ? userRoom.size : 0;

  // Only broadcast online status if it's the user's first connection
  if (numConnections === 0) {
    User.findById(userId).select('isOnline').then(userDoc => {
      // Only set online and emit if they were previously offline
      if (!userDoc || !userDoc.isOnline) {
        User.findByIdAndUpdate(userId, { isOnline: true, lastSeenAt: null }).catch(console.error);
        socket.broadcast.emit('user_online', { userId });
      }
    });
  }

  // Monitor disconnecting event (before rooms are left) to count remaining connections
  socket.on('disconnecting', async () => {
    const activeRoom = io.sockets.adapter.rooms.get(`user:${userId}`);
    const connectionsRemaining = activeRoom ? activeRoom.size : 0;

    // Only mark offline if this is the last active tab/socket disconnecting
    if (connectionsRemaining <= 1) {
      // Debounce the offline status by 3 seconds
      const timeout = setTimeout(async () => {
        offlineTimeouts.delete(userId);
        
        // Double check they didn't reconnect in the meantime
        const currentRoom = io.sockets.adapter.rooms.get(`user:${userId}`);
        if (!currentRoom || currentRoom.size === 0) {
          await User.findByIdAndUpdate(userId, {
            isOnline: false,
            lastSeenAt: new Date(),
          }).catch(console.error);
          io.emit('user_offline', { userId, lastSeenAt: new Date() });
        }
      }, 3000);

      offlineTimeouts.set(userId, timeout);
    }
  });
};

module.exports = presenceHandler;
