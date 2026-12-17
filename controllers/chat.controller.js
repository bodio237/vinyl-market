const chatService = require('../services/chat.service');
const { emitChatMessage } = require('../sockets/chat.socket');

async function create(req, res, next) {
    try {
        const result = await chatService.createChat(
            String(req.user._id),
            req.body
        );

        res.status(result.created ? 201 : 200).json(result.chat);
    } catch (error) {
        next(error);
    }
}

async function list(req, res, next) {
    try {
        const chats = await chatService.listChats(
            String(req.user._id)
        );

        res.status(200).json(chats);
    } catch (error) {
        next(error);
    }
}

async function get(req, res, next) {
    try {
        const chat = await chatService.getChat(
            String(req.user._id),
            req.params.id
        );

        res.status(200).json(chat);
    } catch (error) {
        next(error);
    }
}

async function messages(req, res, next) {
    try {
        const messages = await chatService.getMessages(
            String(req.user._id),
            req.params.id
        );

        res.status(200).json(messages);
    } catch (error) {
        next(error);
    }
}

async function send(req, res, next) {
    try {
        const message = await chatService.sendMessage(
            String(req.user._id),
            req.params.id,
            req.body
        );

        try {
            await emitChatMessage(req.app.get('io'), message);
        } catch (error) {
            console.error('Chat broadcast failed');
        }

        res.status(201).json(message);
    } catch (error) {
        next(error);
    }
}

module.exports = {
    create,
    list,
    get,
    messages,
    send
};
