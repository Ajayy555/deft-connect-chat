const mongoose = require('mongoose');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const User = require('../models/User');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/conversations
const listConversations = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  const conversations = await Conversation.find({ members: userId })
    .populate('members', '_id name email role avatarUrl isOnline lastSeenAt')
    .populate('createdBy', '_id name email')
    .sort({ updatedAt: -1 })
    .lean();

  const conversationIds = conversations.map(c => c._id);
  const unreadCounts = await Message.aggregate([
    { 
      $match: { 
        conversationId: { $in: conversationIds },
        'seenBy.userId': { $ne: new mongoose.Types.ObjectId(userId) }
      } 
    },
    { $group: { _id: '$conversationId', count: { $sum: 1 } } }
  ]);
  
  const unreadMap = {};
  unreadCounts.forEach(u => unreadMap[u._id.toString()] = u.count);
  
  const conversationsWithUnread = conversations.map(c => ({
    ...c,
    unreadCount: unreadMap[c._id.toString()] || 0
  }));

  sendSuccess(res, 200, conversationsWithUnread);
});

// POST /api/conversations/direct/:userId
const getOrCreateDirect = asyncHandler(async (req, res) => {
  const myId = req.user._id;
  const otherId = req.params.userId;

  if (myId.toString() === otherId) {
    return sendError(res, 400, 'Cannot create a conversation with yourself');
  }

  const otherUser = await User.findById(otherId).select('_id name');
  if (!otherUser) return sendError(res, 404, 'User not found');

  // Deterministic pair key
  const ids = [myId.toString(), otherId].sort();
  const pairKey = ids.join('_');

  let conversation = await Conversation.findOne({ pairKey })
    .populate('members', '_id name email role avatarUrl isOnline lastSeenAt')
    .lean();

  if (!conversation) {
    const created = await Conversation.create({
      type: 'direct',
      members: ids,
      pairKey,
    });
    conversation = await Conversation.findById(created._id)
      .populate('members', '_id name email role avatarUrl isOnline lastSeenAt')
      .lean();

    // Broadcast to the other member so their socket dynamically joins the room
    const io = req.app.get('io');
    if (io) {
      io.to(`user:${otherId}`).emit('new_conversation', conversation);
    }
  }

  sendSuccess(res, 200, conversation);
});

// POST /api/conversations/group  (Admin only)
const createGroup = asyncHandler(async (req, res) => {
  const adminId = req.user._id;
  const { name, members } = req.body;

  // Validate members exist
  const memberIds = [...new Set([...members, adminId.toString()])];
  const users = await User.find({ _id: { $in: memberIds } }).select('_id').lean();
  if (users.length !== memberIds.length) {
    return sendError(res, 400, 'One or more member IDs are invalid');
  }

  const conversation = await Conversation.create({
    type: 'group',
    name,
    members: memberIds,
    createdBy: adminId,
  });

  const populated = await Conversation.findById(conversation._id)
    .populate('members', '_id name email role avatarUrl isOnline lastSeenAt')
    .populate('createdBy', '_id name email')
    .lean();

  // Send socket events and notifications
  const io = req.app.get('io');
  const Notification = require('../models/Notification');
  const { sendPushNotification } = require('../services/firebase.service');
  
  const adminUser = await User.findById(adminId);
  const adminName = adminUser ? adminUser.name : 'Admin';
  const notificationDocs = [];
  const otherMembers = memberIds.filter(id => id.toString() !== adminId.toString());

  if (otherMembers.length > 0) {
    const usersToNotify = await User.find({ _id: { $in: otherMembers } });

    usersToNotify.forEach(u => {
      // 1. Emit socket to dynamically add group on frontend
      if (io) {
        io.to(`user:${u._id.toString()}`).emit('new_conversation', populated);
      }

      // 2. DB Notification
      notificationDocs.push({
        recipient: u._id,
        sender: adminId,
        type: 'GROUP_INVITE',
        content: `You have been added to the group: ${name}`,
        relatedId: conversation._id
      });

      // 3. Push Notification
      if (u.fcmToken) {
        sendPushNotification(
          u.fcmToken,
          'New Group Added',
          `${adminName} added you to the group: ${name}`,
          { type: 'group_invite', conversationId: conversation._id.toString() }
        );
      }
    });

    if (notificationDocs.length > 0) {
      const savedNotifications = await Notification.insertMany(notificationDocs);
      const populatedNotifications = await Notification.populate(savedNotifications, {
        path: 'sender',
        select: '_id name email role avatarUrl'
      });
      populatedNotifications.forEach(notif => {
        if (io) {
          io.to(`user:${notif.recipient.toString()}`).emit('new_notification', notif);
        }
      });
    }
  }

  // Emit to admin as well
  if (io) {
    io.to(`user:${adminId.toString()}`).emit('new_conversation', populated);
  }

  sendSuccess(res, 201, populated, 'Group created');
});

// PATCH /api/conversations/:id/members  (Admin only)
const updateMembers = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { add = [], remove = [] } = req.body;

  const conversation = await Conversation.findById(id);
  if (!conversation) return sendError(res, 404, 'Conversation not found');
  if (conversation.type !== 'group') return sendError(res, 400, 'Only group conversations support member management');

  const ops = {};
  if (add.length) ops.$addToSet = { members: { $each: add } };
  if (remove.length) ops.$pull = { members: { $in: remove } };

  const updated = await Conversation.findByIdAndUpdate(id, ops, { new: true })
    .populate('members', '_id name email role avatarUrl isOnline lastSeenAt')
    .populate('createdBy', '_id name email')
    .lean();

  const io = req.app.get('io');
  const Notification = require('../models/Notification');
  const { sendPushNotification } = require('../services/firebase.service');
  const User = require('../models/User');

  // Emit to added members
  if (add.length > 0) {
    const addedUsers = await User.find({ _id: { $in: add } });
    const notificationDocs = [];

    addedUsers.forEach(u => {
      if (io) {
        io.to(`user:${u._id.toString()}`).emit('new_conversation', updated);
      }

      notificationDocs.push({
        recipient: u._id,
        sender: req.user._id,
        type: 'GROUP_INVITE',
        content: `You have been added to the group: ${conversation.name}`,
        relatedId: conversation._id
      });

      if (u.fcmToken) {
        sendPushNotification(
          u.fcmToken,
          'Added to Group',
          `You have been added to the group: ${conversation.name}`,
          { type: 'group_invite', conversationId: conversation._id.toString() }
        );
      }
    });

    if (notificationDocs.length > 0) {
      const savedNotifications = await Notification.insertMany(notificationDocs);
      const populatedNotifications = await Notification.populate(savedNotifications, {
        path: 'sender',
        select: '_id name email role avatarUrl'
      });
      populatedNotifications.forEach(notif => {
        if (io) {
          io.to(`user:${notif.recipient.toString()}`).emit('new_notification', notif);
        }
      });
    }
  }

  // Emit to removed members
  if (remove.length > 0 && io) {
    remove.forEach(memberId => {
      io.to(`user:${memberId.toString()}`).emit('conversation_deleted', { conversationId: id });
    });
  }

  // Emit update to all remaining members so their member lists refresh
  if (io) {
    io.to(`conv:${id}`).emit('conversation_updated', updated);
  }

  sendSuccess(res, 200, updated, 'Members updated');
});

// DELETE /api/conversations/:id (Delete/Clear conversation)
const deleteConversation = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user._id.toString();
  const userRole = req.user.role;

  const conversation = await Conversation.findById(id);
  if (!conversation) return sendError(res, 404, 'Conversation not found');

  // Check permission
  const isMember = conversation.members.some((m) => m.toString() === userId);
  if (!isMember && userRole !== 'Admin') {
    return sendError(res, 403, 'You do not have permission to delete this conversation');
  }

  if (conversation.type === 'group' && userRole !== 'Admin' && conversation.createdBy?.toString() !== userId) {
    return sendError(res, 403, 'Only admins or the group creator can delete a group channel');
  }

  // Delete all messages in conversation
  await Message.deleteMany({ conversationId: id });
  await Conversation.findByIdAndDelete(id);

  // Broadcast deletion via socket
  const io = req.app.get('io');
  if (io) {
    io.to(`conv:${id}`).emit('conversation_deleted', { conversationId: id });
    for (const memberId of conversation.members) {
      io.to(`user:${memberId.toString()}`).emit('conversation_deleted', { conversationId: id });
    }
  }

  sendSuccess(res, 200, { conversationId: id }, 'Conversation deleted successfully');
});

module.exports = {
  listConversations,
  getOrCreateDirect,
  createGroup,
  updateMembers,
  deleteConversation,
};
