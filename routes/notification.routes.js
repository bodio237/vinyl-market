const express = require('express');
const controller = require(
    '../controllers/notification.controller'
);
const { authenticate } = require(
    '../middlewares/auth.middleware'
);

const router = express.Router();

router.use(authenticate);

router.get('/', controller.getNotifications);

router.patch('/read-all', controller.markAllAsRead);

router.patch('/:id/read', controller.markAsRead);

module.exports = router;
