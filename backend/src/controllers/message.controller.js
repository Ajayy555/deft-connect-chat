const path = require('path');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { uploadFileToStorage } = require('../services/storage.service');

// Helper — verify req.user is member of conversation
const assertMember = async (conversationId, userId) => {
  const conv = await Conversation.findOne({
    _id: conversationId,
    members: userId,
  });
  return conv;
};

// GET /api/conversations/:id/messages  (cursor-paginated)
const getMessages = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user._id;

  // Server-side membership gate
  const conv = await assertMember(id, userId);
  if (!conv) return sendError(res, 403, 'You are not a member of this conversation');

  const LIMIT = 30;
  const { before } = req.query; // cursor: ISO date string of oldest message client has

  const filter = { conversationId: id, isDeleted: false };
  if (before) {
    filter.createdAt = { $lt: new Date(before) };
  }

  const messages = await Message.find(filter)
    .select('-__v')
    .populate('senderId', '_id name email avatarUrl')
    .sort({ createdAt: -1 })
    .limit(LIMIT)
    .lean();

  // Return in ascending order for the client
  const ordered = messages.reverse();
  const hasMore = messages.length === LIMIT;

  sendSuccess(res, 200, { messages: ordered, hasMore });
});

// POST /api/conversations/:id/messages  (text)
const sendMessage = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user._id;
  const { type = 'text', text } = req.body;

  const conv = await assertMember(id, userId);
  if (!conv) return sendError(res, 403, 'Not a member of this conversation');

  const msg = await Message.create({
    conversationId: id,
    senderId: userId,
    type,
    text: text || null,
    seenBy: [{ userId, seenAt: new Date() }],
  });

  // Update denormalized lastMessage
  conv.lastMessage = { text: text || `[${type}]`, senderId: userId, createdAt: msg.createdAt };
  conv.updatedAt = new Date();
  await conv.save();

  const populated = await Message.findById(msg._id)
    .populate('senderId', '_id name email avatarUrl')
    .lean();

  // Broadcast to socket room
  const io = req.app.get('io');
  if (io) {
    io.to(`conv:${id}`).emit('receive_message', populated);
  }

  // Send push notification and create DB notification for other members
  const { sendPushNotification } = require('../services/firebase.service');
  const User = require('../models/User');
  const Notification = require('../models/Notification');
  const otherMembers = conv.members.filter(mId => mId.toString() !== userId.toString());
  
  if (otherMembers.length > 0) {
    const users = await User.find({ _id: { $in: otherMembers } });
    const sender = await User.findById(userId);
    const senderName = sender ? sender.name : 'Someone';
    const msgPreview = text ? text : `[${type}]`;
    const title = conv.type === 'group' ? `${conv.name} - ${senderName}` : senderName;
    
    const notificationDocs = [];

    users.forEach(u => {
      // Only notify if user is offline (in-app real-time socket will update online users)
      if (!u.isOnline) {
        // Create DB notification
        notificationDocs.push({
          recipient: u._id,
          sender: userId,
          type: 'NEW_MESSAGE',
          content: msgPreview,
          relatedId: id
        });

        // Send Push notification
        if (u.fcmToken) {
          sendPushNotification(u.fcmToken, title, msgPreview, {
            conversationId: id.toString(),
            type: 'new_message'
          });
        }
      }
    });

    if (notificationDocs.length > 0) {
      await Notification.insertMany(notificationDocs);
    }
  }

  sendSuccess(res, 201, populated);
});

// POST /api/conversations/:id/messages/upload  (multipart — image/audio/file)
const uploadMessage = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user._id;

  const conv = await assertMember(id, userId);
  if (!conv) return sendError(res, 403, 'Not a member of this conversation');

  if (!req.file) return sendError(res, 400, 'No file uploaded');

  const { mimetype, size, originalname } = req.file;

  let msgType = 'file';
  if (mimetype.startsWith('image/')) {
    msgType = 'image';
  } else if (
    mimetype.startsWith('audio/') ||
    mimetype.includes('webm') ||
    mimetype.includes('ogg') ||
    mimetype.includes('mp4')
  ) {
    msgType = 'voice';
  }

  // Upload to Cloudinary if configured, else keep in local storage
  const storageResult = await uploadFileToStorage(req.file, 'team-chat/attachments');

  // Parse optional voice duration from form data
  const durationSec = req.body.durationSec ? parseFloat(req.body.durationSec) : null;

  const msg = await Message.create({
    conversationId: id,
    senderId: userId,
    type: msgType,
    text: null, // explicit null so placeholder text is not printed in bubbles
    attachment: {
      url: storageResult.url,
      mimeType: mimetype,
      sizeBytes: size,
      durationSec,
    },
    seenBy: [{ userId, seenAt: new Date() }],
  });

  // Update denormalized lastMessage
  const preview = msgType === 'image'
    ? '📷 Image'
    : msgType === 'voice'
    ? '🎙️ Voice note'
    : `📎 File: ${originalname}`;

  conv.lastMessage = { text: preview, senderId: userId, createdAt: msg.createdAt };
  conv.updatedAt = new Date();
  await conv.save();

  const populated = await Message.findById(msg._id)
    .populate('senderId', '_id name email avatarUrl')
    .lean();

  // Broadcast to socket room
  const io = req.app.get('io');
  if (io) {
    io.to(`conv:${id}`).emit('receive_message', populated);
  }

  // Send push notification and create DB notification for other members
  const { sendPushNotification } = require('../services/firebase.service');
  const User = require('../models/User');
  const Notification = require('../models/Notification');
  const otherMembers = conv.members.filter(mId => mId.toString() !== userId.toString());
  
  if (otherMembers.length > 0) {
    const users = await User.find({ _id: { $in: otherMembers } });
    const sender = await User.findById(userId);
    const senderName = sender ? sender.name : 'Someone';
    const title = conv.type === 'group' ? `${conv.name} - ${senderName}` : senderName;
    
    const notificationDocs = [];

    users.forEach(u => {
      // Only notify if user is offline (in-app real-time socket will update online users)
      if (!u.isOnline) {
        // Create DB notification
        notificationDocs.push({
          recipient: u._id,
          sender: userId,
          type: 'NEW_MESSAGE',
          content: preview,
          relatedId: id
        });

        // Send Push notification
        if (u.fcmToken) {
          sendPushNotification(u.fcmToken, title, preview, {
            conversationId: id.toString(),
            type: 'new_message'
          });
        }
      }
    });

    if (notificationDocs.length > 0) {
      await Notification.insertMany(notificationDocs);
    }
  }

  sendSuccess(res, 201, populated);
});

// PATCH /api/conversations/:id/seen  (Mark all messages in conversation as seen)
const markConversationSeen = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { id } = req.params;

  const conv = await assertMember(id, userId);
  if (!conv) return sendError(res, 403, 'Not a member');

  const now = new Date();
  await Message.updateMany(
    { conversationId: id, 'seenBy.userId': { $ne: userId } },
    { $push: { seenBy: { userId, seenAt: now } } }
  );

  const io = req.app.get('io');
  if (io) {
    io.to(`conv:${id}`).emit('conversation_seen', {
      conversationId: id,
      userId: userId.toString(),
      seenAt: now,
    });
  }

  sendSuccess(res, 200, { conversationId: id, seenAt: now }, 'Conversation marked as seen');
});

// PATCH /api/messages/:id/seen
const markSeen = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { id } = req.params;

  const msg = await Message.findById(id);
  if (!msg) return sendError(res, 404, 'Message not found');

  // Membership check via conversation
  const conv = await assertMember(msg.conversationId, userId);
  if (!conv) return sendError(res, 403, 'Not a member');

  const alreadySeen = msg.seenBy.some((s) => s.userId.toString() === userId.toString());
  if (!alreadySeen) {
    msg.seenBy.push({ userId, seenAt: new Date() });
    await msg.save();

    const io = req.app.get('io');
    if (io) {
      io.to(`conv:${msg.conversationId}`).emit('message_seen', {
        messageId: id,
        conversationId: msg.conversationId,
        userId,
        seenAt: new Date(),
      });
    }
  }

  sendSuccess(res, 200, { messageId: id, seenBy: msg.seenBy });
});

module.exports = { getMessages, sendMessage, uploadMessage, markSeen, markConversationSeen };
