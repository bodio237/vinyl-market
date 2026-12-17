const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/user.model');
const { registerChatHandlers } = require('./chat.socket');

function userRoom(userId) {
    return `user:${userId}`;
}

function initSockets(server) {
    const io = new Server(server);

    io.use(async (socket, next) => {
        try {
            const token = socket.handshake.auth?.token;

            if (!token || typeof token !== 'string') {
                return next(new Error('Authentication required'));
            }

            const decoded = jwt.verify(
                token,
                process.env.JWT_SECRET,
                { algorithms: ['HS256'] }
            );

            if (
                !decoded ||
                typeof decoded.sub !== 'string' ||
                !mongoose.isObjectIdOrHexString(decoded.sub) ||
                !Number.isFinite(decoded.exp)
            ) {
                return next(new Error('Invalid token'));
            }

            const user = await User.findById(decoded.sub)
                .select('_id username role sessionVersion');

            if (!user) {
                return next(new Error('User not found'));
            }

            if ((decoded.sessionVersion ?? 0) !==
                (user.sessionVersion ?? 0)) {
                return next(new Error('Session revoked'));
            }

            socket.data.userId = user._id.toString();
            socket.data.role = user.role;
            socket.data.sessionVersion = user.sessionVersion ?? 0;
            socket.data.expiresAt = decoded.exp * 1000;

            next();

        } catch (error) {
            next(new Error('Invalid or expired token'));
        }
    });

    io.on('connection', (socket) => {
        const remaining = socket.data.expiresAt - Date.now();

        if (remaining <= 0) {
            return socket.disconnect(true);
        }

        socket.join(userRoom(socket.data.userId));

        const timer = setTimeout(() => {
            socket.disconnect(true);
        }, Math.min(remaining, 2147483647));

        socket.on('disconnect', () => {
            clearTimeout(timer);
        });

        registerChatHandlers(socket);

        socket.emit('session:ready', {
            userId: socket.data.userId
        });

        console.log('Socket connected:', socket.data.userId);
    });

    console.log('Socket.IO initialized');

    return io;
}

function emitToUser(io, userId, event, payload) {
    io.to(userRoom(userId)).emit(event, payload);
}

function disconnectUserSessions(io, userId) {
    if (io) {
        io.in(userRoom(userId)).disconnectSockets(true);
    }
}

module.exports = {
    initSockets,
    emitToUser,
    disconnectUserSessions
};
