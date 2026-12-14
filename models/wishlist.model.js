const mongoose = require('mongoose');

const wishlistSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    recordId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Record',
        required: true
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

wishlistSchema.index(
    { userId: 1, recordId: 1 },
    { unique: true }
);

module.exports = mongoose.model(
    'Wishlist',
    wishlistSchema
);
