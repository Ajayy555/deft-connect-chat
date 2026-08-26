const express = require('express');
const router = express.Router();
const {
  listConversations,
  getOrCreateDirect,
  createGroup,
  updateMembers,
  deleteConversation,
} = require('../controllers/conversation.controller');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const { createGroupSchema, sendMessageSchema } = require('../validators/message.schema');
const { updateMembersSchema } = require('../validators/user.schema');

// Message controller (mounted here for convenience under /conversations/:id/messages)
const {
  getMessages,
  sendMessage,
  uploadMessage,
  markConversationSeen,
} = require('../controllers/message.controller');
const { upload, handleUploadError } = require('../middlewares/upload');

router.use(authenticate);

router.get('/', listConversations);
router.post('/direct/:userId', getOrCreateDirect);
router.post('/group', authorize('Admin'), validate(createGroupSchema), createGroup);
router.patch('/:id/members', authorize('Admin'), validate(updateMembersSchema), updateMembers);
router.delete('/:id', deleteConversation);
router.patch('/:id/seen', markConversationSeen);

// Message sub-routes
router.get('/:id/messages', getMessages);
router.post('/:id/messages', validate(sendMessageSchema), sendMessage);
router.post('/:id/messages/upload', upload.single('file'), handleUploadError, uploadMessage);

module.exports = router;
