const express = require('express');
const router = express.Router();
const { markSeen } = require('../controllers/message.controller');
const authenticate = require('../middlewares/authenticate');

router.use(authenticate);
router.patch('/:id/seen', markSeen);

module.exports = router;
