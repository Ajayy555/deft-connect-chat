const Notification = require('../models/Notification');
const { sendSuccess, sendError } = require('../utils/apiResponse');

exports.getNotifications = async (req, res, next) => {
  try {
    const notifications = await Notification.find({ recipient: req.user._id })
      .sort({ createdAt: -1 })
      .limit(50)
      .populate('sender', 'name email avatarUrl');

    return sendSuccess(res, 200, notifications);
  } catch (error) {
    next(error);
  }
};

exports.markAsRead = async (req, res, next) => {
  try {
    const { id } = req.params;
    const notification = await Notification.findOneAndUpdate(
      { _id: id, recipient: req.user._id },
      { read: true },
      { new: true }
    );
    if (!notification) {
      return sendError(res, 404, 'Notification not found');
    }
    return sendSuccess(res, 200, notification);
  } catch (error) {
    next(error);
  }
};

exports.markAllAsRead = async (req, res, next) => {
  try {
    await Notification.updateMany(
      { recipient: req.user._id, read: false },
      { read: true }
    );
    return sendSuccess(res, 200, { message: 'All notifications marked as read' });
  } catch (error) {
    next(error);
  }
};
