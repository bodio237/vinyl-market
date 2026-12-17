const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
    chat: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Chat',
        required: true,
        immutable: true
    },
    from: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        immutable: true
    },
    text: {
        type: String,
        required: true,
        trim: true,
        maxlength: 2000
    }
}, {
    timestamps: {
        createdAt: true,
        updatedAt: false
    }
});

messageSchema.index({
    chat: 1,
    createdAt: 1,
    _id: 1
});

module.exports = mongoose.model('Message', messageSchema);
