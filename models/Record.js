const mongoose = require('mongoose');
const offerSchema = require('./Offer');

const recordSchema = new mongoose.Schema({
    title: {
        type: String,
        required: true,
        trim: true
    },
    artist: {
        type: String,
        required: true,
        trim: true,
        index: true
    },
    genre: {
        type: String,
        required: true,
        trim: true
    },
    year: {
        type: Number,
        min: 1900,
        max: new Date().getFullYear(),
        validate: Number.isInteger
    },
    condition: {
        type: String,
        enum: ['M', 'NM', 'VG+', 'VG', 'G'],
        required: true
    },
    price: {
        type: Number,
        required: true,
        min: 0.01
    },
    description: {
        type: String,
        trim: true,
        default: ''
    },
    coverImage: {
        type: String,
        default: null
    },
    seller: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    status: {
        type: String,
        enum: ['for_sale', 'sold'],
        default: 'for_sale'
    },
    offers: {
        type: [offerSchema],
        default: []
    },
    acceptedOfferId: {
        type: mongoose.Schema.Types.ObjectId,
        default: null
    },
    isHidden: {
        type: Boolean,
        default: false
    }
}, {
    timestamps: true
});

recordSchema.index({
    title: 'text',
    artist: 'text',
    description: 'text'
}, {
    name: 'record_text',
    default_language: 'none'
});

// Lookup indexes for personal listings and embedded offers.
recordSchema.index({ seller: 1, createdAt: -1 });
recordSchema.index({ 'offers.buyer': 1 });
recordSchema.index({ 'offers._id': 1 });

module.exports = mongoose.model('Record', recordSchema);
