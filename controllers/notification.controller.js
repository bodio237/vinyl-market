const notificationService = require(
    '../services/notification.service'
);

async function getNotifications(req, res) {
    const notifications =
        await notificationService.getNotifications(req.user._id);

    res.status(200).json(notifications);
}

async function markAsRead(req, res) {
    const notification =
        await notificationService.markAsRead(
            req.user._id,
            req.params.id
        );

    res.status(200).json(notification);
}

async function markAllAsRead(req, res) {
    const result =
        await notificationService.markAllAsRead(req.user._id);

    res.status(200).json(result);
}

module.exports = {
    getNotifications,
    markAsRead,
    markAllAsRead
};
