const Chat = require('../models/Chat');
const Message = require('../models/Message');
const Record = require('../models/Record');
const User = require('../models/user.model');
const { AuthError } = require('./auth.service');

function validateId(value) {
    if (
        typeof value !== 'string' ||
        !/^[a-fA-F0-9]{24}$/.test(value)
    ) {
        throw new AuthError(400, 'Invalid identifier');
    }

    return value;
}

function validateBody(body, field) {
    if (
        !body ||
        typeof body !== 'object' ||
        Array.isArray(body) ||
        Object.keys(body).length !== 1 ||
        !Object.hasOwn(body, field)
    ) {
        throw new AuthError(400, 'Invalid request body');
    }
}

function sameId(a, b) {
    return String(a) === String(b);
}

function messageDTO(message) {
    return {
        _id: String(message._id),
        chat: String(message.chat),
        from: String(message.from),
        text: message.text,
        createdAt: message.createdAt
    };
}

function publicParticipant(user, id) {
    return {
        _id: String(id),
        username: user?.username ?? 'Utilisateur supprime'
    };
}

function canSend(chat, record) {
    return Boolean(
        record &&
        !record.isHidden &&
        sameId(record.seller, chat.seller) &&
        ['for_sale', 'sold'].includes(record.status)
    );
}

async function chatDTO(chat) {
    const [record, buyer, seller, lastMessage] =
        await Promise.all([
            Record.findById(chat.record)
                .select('_id title artist seller status isHidden')
                .lean(),

            User.findById(chat.buyer)
                .select('_id username')
                .lean(),

            User.findById(chat.seller)
                .select('_id username')
                .lean(),

            Message.findOne({ chat: chat._id })
                .sort({ createdAt: -1, _id: -1 })
                .lean()
        ]);

    const open = canSend(chat, record);

    const updatedAt =
        lastMessage &&
        lastMessage.createdAt > chat.updatedAt
            ? lastMessage.createdAt
            : chat.updatedAt;

    return {
        _id: String(chat._id),

        record: {
            _id: String(chat.record),
            title: open ? record.title : chat.recordTitle,
            artist: open ? record.artist : chat.recordArtist
        },

        buyer: publicParticipant(buyer, chat.buyer),
        seller: publicParticipant(seller, chat.seller),

        canSend: open && Boolean(buyer && seller),

        lastMessage: lastMessage
            ? messageDTO(lastMessage)
            : null,

        createdAt: chat.createdAt,
        updatedAt
    };
}

async function getParticipantChat(userId, chatId) {
    validateId(chatId);

    const chat = await Chat.findOne({
        _id: chatId,
        $or: [
            { buyer: userId },
            { seller: userId }
        ]
    });

    if (!chat) {
        throw new AuthError(404, 'Chat not found');
    }

    return chat;
}

async function createChat(userId, body) {
    validateBody(body, 'recordId');

    const recordId = validateId(body.recordId);

    await Chat.init();

    const record = await Record.findById(recordId);

    const existing = await Chat.findOne({
        record: recordId,
        buyer: userId,
        ...(record ? { seller: record.seller } : {})
    }).sort({ updatedAt: -1 });

    if (existing) {
        return {
            created: false,
            chat: await chatDTO(existing)
        };
    }

    if (!record || record.isHidden) {
        throw new AuthError(404, 'Record not found');
    }

    if (sameId(record.seller, userId)) {
        throw new AuthError(
            409,
            'Cannot create a chat with yourself'
        );
    }

    if (record.status !== 'for_sale') {
        throw new AuthError(
            409,
            'Record is not available'
        );
    }

    if (!(await User.exists({ _id: record.seller }))) {
        throw new AuthError(404, 'Seller not found');
    }

    const filter = {
        record: record._id,
        buyer: userId,
        seller: record.seller
    };

    let chat;

    try {
        chat = await Chat.create({
            ...filter,
            recordTitle: record.title,
            recordArtist: record.artist || ''
        });
    } catch (error) {
        if (error.code !== 11000) throw error;

        chat = await Chat.findOne(filter);

        if (!chat) throw error;

        return {
            created: false,
            chat: await chatDTO(chat)
        };
    }

    return {
        created: true,
        chat: await chatDTO(chat)
    };
}

async function listChats(userId) {
    const chats = await Chat.find({
        $or: [
            { buyer: userId },
            { seller: userId }
        ]
    }).sort({ updatedAt: -1 });

    const result = await Promise.all(chats.map(chatDTO));

    return result.sort(
        (a, b) =>
            new Date(b.updatedAt) - new Date(a.updatedAt)
    );
}

async function getChat(userId, chatId) {
    const chat = await getParticipantChat(userId, chatId);

    return chatDTO(chat);
}

async function getMessages(userId, chatId) {
    const chat = await getParticipantChat(userId, chatId);

    const messages = await Message.find({
        chat: chat._id
    }).sort({
        createdAt: 1,
        _id: 1
    });

    return messages.map(messageDTO);
}

async function sendMessage(userId, chatId, body) {
    const chat = await getParticipantChat(userId, chatId);

    validateBody(body, 'text');

    if (typeof body.text !== 'string') {
        throw new AuthError(400, 'Invalid message text');
    }

    const text = body.text.trim();

    if (!text || text.length > 2000) {
        throw new AuthError(
            400,
            'Message must contain between 1 and 2000 characters'
        );
    }

    const record = await Record.findById(chat.record);

    if (!canSend(chat, record)) {
        throw new AuthError(409, 'Chat is closed');
    }

    const peerId = sameId(userId, chat.buyer)
        ? chat.seller
        : chat.buyer;

    if (!(await User.exists({ _id: peerId }))) {
        throw new AuthError(409, 'Chat is closed');
    }

    const message = await Message.create({
        chat: chat._id,
        from: userId,
        text
    });

    try {
        await Chat.updateOne(
            { _id: chat._id },
            {
                $max: {
                    updatedAt: message.createdAt
                }
            },
            { timestamps: false }
        );
    } catch (error) {
        console.error('Chat activity update failed');
    }

    return messageDTO(message);
}

module.exports = {
    createChat,
    listChats,
    getChat,
    getMessages,
    sendMessage,
    getParticipantChat
};
