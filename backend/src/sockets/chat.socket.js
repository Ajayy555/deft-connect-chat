const Message = require('../models/Message');
const Conversation = require('../models/Conversation');

// In-memory flood control per user (simple token bucket)
const messageCounts = new Map();
const RATE_LIMIT_WINDOW_MS = 5000;
const RATE_LIMIT_MAX = 20;

const checkFlood = (userId) => {
  const now = Date.now();
  const entry = messageCounts.get(userId) || { count: 0, resetAt: now + RATE_LIMIT_WINDOW_MS };
  if (now > entry.resetAt) {
    messageCounts.set(userId, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }
  if (entry.count >= RATE_LIMIT_MAX) return true;
  entry.count++;
  messageCounts.set(userId, entry);
  return false;
};

/**
 * Chat socket handler.
 */
const chatHandler = (io, socket) => {
  const userId = socket.user._id.toString();

  // Auto-join personal room
  socket.join(`user:${userId}`);

  // join_conversations — auto-join all conversation rooms the user is a member of
  socket.on('join_conversations', async () => {
    try {
      const conversations = await Conversation.find({ members: userId }).select('_id').lean();
      for (const conv of conversations) {
        socket.join(`conv:${conv._id}`);
      }
    } catch (err) {
      socket.emit('error', { message: 'Failed to join conversations' });
    }
  });

  // send_message
  socket.on('send_message', async ({ conversationId, type = 'text', text, attachment }, callback) => {
    try {
      if (checkFlood(userId)) {
        const errorMsg = 'Slow down — sending messages too fast';
        socket.emit('error', { message: errorMsg });
        if (typeof callback === 'function') callback({ success: false, message: errorMsg });
        return;
      }

      // Server-side membership check
      const conv = await Conversation.findOne({ _id: conversationId, members: userId });
      if (!conv) {
        const errorMsg = 'Not a member of this conversation';
        socket.emit('error', { message: errorMsg });
        if (typeof callback === 'function') callback({ success: false, message: errorMsg });
        return;
      }

      // Ensure sender socket is in the conversation room
      socket.join(`conv:${conversationId}`);

      const msg = await Message.create({
        conversationId,
        senderId: userId,
        type,
        text: text || null,
        attachment: attachment || undefined,
        seenBy: [{ userId, seenAt: new Date() }],
      });

      // Update denormalized lastMessage
      const preview = text || (type === 'voice' ? '🎙️ Voice note' : type === 'image' ? '📷 Image' : `📎 File`);
      conv.lastMessage = { text: preview, senderId: userId, createdAt: msg.createdAt };
      conv.updatedAt = new Date();
      await conv.save();

      const populated = await Message.findById(msg._id)
        .populate('senderId', '_id name email avatarUrl')
        .lean();

      // Broadcast ONCE to conversation room
      io.to(`conv:${conversationId}`).emit('receive_message', populated);

      if (typeof callback === 'function') {
        callback({ success: true, data: populated });
      }
    } catch (err) {
      console.error('[Socket send_message error]:', err);
      socket.emit('error', { message: 'Failed to send message' });
      if (typeof callback === 'function') callback({ success: false, message: err.message });
    }
  });

  // typing / stop_typing
  socket.on('typing', ({ conversationId }) => {
    socket.to(`conv:${conversationId}`).emit('typing', { userId, conversationId });
  });

  socket.on('stop_typing', ({ conversationId }) => {
    socket.to(`conv:${conversationId}`).emit('stop_typing', { userId, conversationId });
  });

  // mark_seen (single message)
  socket.on('mark_seen', async ({ conversationId, messageId }) => {
    try {
      const conv = await Conversation.findOne({ _id: conversationId, members: userId }).lean();
      if (!conv) return;

      const msg = await Message.findById(messageId);
      if (!msg) return;

      const alreadySeen = msg.seenBy.some((s) => s.userId.toString() === userId);
      if (!alreadySeen) {
        msg.seenBy.push({ userId, seenAt: new Date() });
        await msg.save();
      }

      io.to(`conv:${conversationId}`).emit('message_seen', {
        messageId,
        conversationId,
        userId,
        seenAt: new Date(),
      });
    } catch (err) {
      socket.emit('error', { message: 'Failed to mark seen' });
    }
  });

  // mark_conversation_seen (all unread messages in conversation)
  socket.on('mark_conversation_seen', async ({ conversationId }) => {
    try {
      const conv = await Conversation.findOne({ _id: conversationId, members: userId }).lean();
      if (!conv) return;

      const now = new Date();
      await Message.updateMany(
        { conversationId, 'seenBy.userId': { $ne: userId } },
        { $push: { seenBy: { userId, seenAt: now } } }
      );

      io.to(`conv:${conversationId}`).emit('conversation_seen', {
        conversationId,
        userId,
        seenAt: now,
      });
    } catch (err) {
      console.error('Failed to mark conversation seen:', err);
    }
  });
};

module.exports = chatHandler;
