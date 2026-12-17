const User = require('../models/user.model');
const { getParticipantChat } = require('../services/chat.service');

function chatRoom(id) {
    return `chat:${id}`;
}

function validId(id) {
    return typeof id === 'string' &&
        /^[a-fA-F0-9]{24}$/.test(id);
}

async function validSession(socket) {
    if (Date.now() >= socket.data.expiresAt) {
        return false;
    }

    const user = await User.findById(socket.data.userId)
        .select('_id sessionVersion')
        .lean();

    return Boolean(
        user &&
        (user.sessionVersion ?? 0) === socket.data.sessionVersion
    );
}

function registerChatHandlers(socket) {
    const pending = new Map();

    socket.on('join_room', async (chatId, ack) => {
        const reply = typeof ack === 'function'
            ? ack
            : () => {};

        if (!validId(chatId)) {
            return reply({
                ok: false,
                error: 'Invalid chat identifier'
            });
        }

        const id = chatId.toLowerCase();
        const attempt = Symbol();
        pending.set(id, attempt);

        try {
            if (!(await validSession(socket))) {
                reply({ ok: false, error: 'Session revoked or expired' });
                return socket.disconnect(true);
            }

            const chat = await getParticipantChat(
                socket.data.userId,
                id
            );

            if (!(await validSession(socket))) {
                reply({ ok: false, error: 'Session revoked or expired' });
                return socket.disconnect(true);
            }

            if (!socket.connected || pending.get(id) !== attempt) {
                return reply({
                    ok: false,
                    error: 'Room request cancelled'
                });
            }

            await socket.join(chatRoom(String(chat._id)));

            reply({ ok: true });

        } catch (error) {
            reply({
                ok: false,
                error: 'Chat unavailable or access denied'
            });
        } finally {
            if (pending.get(id) === attempt) {
                pending.delete(id);
            }
        }
    });

    socket.on('leave_room', async chatId => {
        if (!validId(chatId)) return;

        const id = chatId.toLowerCase();
        pending.delete(id);

        try {
            await socket.leave(chatRoom(id));
        } catch (error) {
            console.error('Chat room leave failed');
        }
    });

    socket.on('disconnect', () => {
        pending.clear();
    });
}

async function emitChatMessage(io, message) {
    if (!io) return;

    const sockets = await io.in(
        chatRoom(message.chat)
    ).fetchSockets();

    await Promise.all(sockets.map(async socket => {
        try {
            if (!(await validSession(socket))) {
                socket.disconnect(true);
                return;
            }

            await getParticipantChat(
                socket.data.userId,
                message.chat
            );

            socket.emit('new_message', message);

        } catch (error) {
            await socket.leave(chatRoom(message.chat));
        }
    }));
}

module.exports = {
    registerChatHandlers,
    emitChatMessage,
    chatRoom
};
