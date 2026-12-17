const mongoose = require('mongoose');

const chatSchema = new mongoose.Schema({
    record: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Record',
        required: true,
        immutable: true
    },
    buyer: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        immutable: true
    },
    seller: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        immutable: true
    },
    recordTitle: {
        type: String,
        required: true
    },
    recordArtist: {
        type: String,
        default: ''
    }
}, {
    timestamps: true
});

chatSchema.index(
    { record: 1, buyer: 1, seller: 1 },
    { unique: true }
);

chatSchema.index({ buyer: 1, updatedAt: -1 });
chatSchema.index({ seller: 1, updatedAt: -1 });

module.exports = mongoose.model('Chat', chatSchema);
