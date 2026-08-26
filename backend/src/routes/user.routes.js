const express = require('express');
const router = express.Router();
const { createUser, listUsers, listWorkspaceUsers, getMe, updateProfile, deleteUser } = require('../controllers/user.controller');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const { createUserSchema } = require('../validators/user.schema');
const { upload, handleUploadError } = require('../middlewares/upload');

router.use(authenticate);

router.get('/me', getMe);
router.patch('/profile', upload.single('avatar'), handleUploadError, updateProfile);
router.get('/workspace', listWorkspaceUsers);
router.get('/', authorize('Admin'), listUsers);
router.post('/', authorize('Admin'), validate(createUserSchema), createUser);
router.delete('/:id', authorize('Admin'), deleteUser);

module.exports = router;
