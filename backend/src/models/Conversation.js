const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['direct', 'group'],
      required: true,
    },
    members: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      required: true,
    },
    name: {
      type: String,
      default: null,
      trim: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    // Denormalized for fast sidebar load — updated on every new message
    lastMessage: {
      text: { type: String, default: null },
      senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      createdAt: { type: Date, default: null },
    },
    // Deterministic pair key for direct chats — "[smallerId]_[largerId]"
    pairKey: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for "my chats" query
conversationSchema.index({ type: 1, members: 1 });
conversationSchema.index({ members: 1 });
// Unique constraint on direct pair to prevent duplicates
conversationSchema.index(
  { pairKey: 1 },
  { unique: true, sparse: true, partialFilterExpression: { pairKey: { $ne: null } } }
);

module.exports = mongoose.model('Conversation', conversationSchema);
