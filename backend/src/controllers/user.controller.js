const User = require('../models/User');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { uploadFileToStorage } = require('../services/storage.service');

// POST /api/users  (Admin only)
const createUser = asyncHandler(async (req, res) => {
  const { name, email, password, role } = req.body;

  const existing = await User.findOne({ email });
  if (existing) return sendError(res, 409, 'A user with that email already exists');

  const user = await User.create({ name, email, password, role });

  sendSuccess(res, 201, {
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  }, 'User created');
});

// GET /api/users  (Authenticated)
const listUsers = asyncHandler(async (req, res) => {
  const users = await User.find({})
    .select('_id name email role avatarUrl isOnline lastSeenAt createdAt')
    .sort({ createdAt: -1 })
    .lean();

  sendSuccess(res, 200, users);
});

// GET /api/users/workspace  (Authenticated)
const listWorkspaceUsers = asyncHandler(async (req, res) => {
  const users = await User.find({})
    .select('_id name email role avatarUrl isOnline lastSeenAt')
    .sort({ createdAt: -1 })
    .lean();

  sendSuccess(res, 200, users);
});

// GET /api/users/me  (Authenticated)
const getMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id)
    .select('_id name email role avatarUrl isOnline lastSeenAt createdAt')
    .lean();

  if (!user) return sendError(res, 404, 'User not found');
  sendSuccess(res, 200, user);
});

// PATCH /api/users/profile (Authenticated — update own profile)
const updateProfile = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { name, avatarUrl, currentPassword, newPassword } = req.body;

  const user = await User.findById(userId).select('+password');
  if (!user) return sendError(res, 404, 'User not found');

  if (name && name.trim()) {
    user.name = name.trim();
  }

  if (avatarUrl !== undefined) {
    user.avatarUrl = avatarUrl;
  }

  if (req.body.fcmToken !== undefined) {
    user.fcmToken = req.body.fcmToken;
  }

  // If avatar file was uploaded
  if (req.file) {
    const storageResult = await uploadFileToStorage(req.file, 'team-chat/avatars');
    user.avatarUrl = storageResult.url;
  }

  // Password update
  if (newPassword) {
    if (!currentPassword) {
      return sendError(res, 400, 'Current password is required to set a new password');
    }
    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return sendError(res, 400, 'Current password is incorrect');
    }
    if (newPassword.length < 8) {
      return sendError(res, 400, 'New password must be at least 8 characters long');
    }
    user.password = newPassword; // Pre-save hook will hash it
  }

  await user.save();

  sendSuccess(res, 200, {
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    avatarUrl: user.avatarUrl,
    isOnline: user.isOnline,
  }, 'Profile updated successfully');
});

// DELETE /api/users/:id  (Admin only)
const deleteUser = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (id === req.user._id) return sendError(res, 400, 'Cannot delete your own account');

  const user = await User.findByIdAndDelete(id);
  if (!user) return sendError(res, 404, 'User not found');

  // Emit socket event to kick out the user if they are currently connected
  const io = req.app.get('io');
  if (io) {
    io.to(`user:${id}`).emit('user_deleted', { userId: id });
  }

  // Cascade cleanup: remove from all conversations
  await Conversation.updateMany({ members: id }, { $pull: { members: id } });
  // Soft-clean their messages (mark deleted) — keep conversation history intact for others
  await Message.updateMany({ senderId: id }, { $set: { isDeleted: true } });

  sendSuccess(res, 200, null, 'User deleted');
});

module.exports = { createUser, listUsers, listWorkspaceUsers, getMe, updateProfile, deleteUser };
