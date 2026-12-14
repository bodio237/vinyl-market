const mongoose = require('mongoose');
const Notification = require('../models/notification.model');
const { AuthError } = require('./auth.service');
const { emitToUser } = require('../sockets');
const eventBus = require('../events/eventBus');

async function getNotifications(userId) {
    return Notification.find({ userId })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean();
}

async function markAsRead(userId, notificationId) {
    if (!mongoose.isObjectIdOrHexString(notificationId)) {
        throw new AuthError(400, 'Invalid notification ID');
    }

    const notification = await Notification.findOneAndUpdate(
        {
            _id: notificationId,
            userId
        },
        {
            $set: { isRead: true }
        },
        { returnDocument: 'after' }
    );

    if (!notification) {
        throw new AuthError(404, 'Notification not found');
    }

    return notification;
}

async function markAllAsRead(userId) {
    const result = await Notification.updateMany(
        { userId, isRead: false },
        { $set: { isRead: true } }
    );

    return { modifiedCount: result.modifiedCount };
}

async function notifyOffer(io, type, data) {
    const messages = {
        'offer.created': 'You received a new offer',
        'offer.accepted': 'Your offer has been accepted',
        'offer.rejected': 'Your offer has been rejected'
    };

    if (!Object.hasOwn(messages, type)) {
        throw new Error('Unsupported notification type');
    }

    const userId = type === 'offer.created'
        ? data.sellerId
        : data.buyerId;

    if (![userId, data.recordId, data.offerId].every(
        value => mongoose.isObjectIdOrHexString(value)
    )) {
        throw new Error('Invalid notification references');
    }

    const notification = await Notification.create({
        userId,
        recordId: data.recordId,
        offerId: data.offerId,
        type,
        message: messages[type]
    });

    emitToUser(
        io,
        userId,
        'notification:new',
        notification.toJSON()
    );

    return notification;
}

function registerNotificationListeners(io) {
    const types = [
        'offer.created',
        'offer.accepted',
        'offer.rejected'
    ];

    for (const type of types) {
        eventBus.on(type, data => {
            notifyOffer(io, type, data).catch(error => {
                console.error('Notification error:', error.message);
            });
        });
    }
}

module.exports = {
    getNotifications,
    markAsRead,
    markAllAsRead,
    notifyOffer,
    registerNotificationListeners
};

