const mongoose = require('mongoose');
const Record = require('../models/Record');
const Wishlist = require('../models/wishlist.model');
const { HttpError } = require('../middlewares/errors');
const { removeCoverFile } = require('../utils/coverFiles');
const buildFilters = require('./record.filters');
const { normalizeMoney } = require('../utils/money');

const conditions = ['M', 'NM', 'VG+', 'VG', 'G'];
const publicFields = '-offers -acceptedOfferId -__v -isHidden';

function validate(data, partial = false) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
        throw new HttpError(400, 'Invalid request body');
    }

    const required = ['title', 'artist', 'genre', 'condition', 'price'];
    const allowed = [...required, 'year', 'description'];
    const result = {};

    if (!partial) {
        for (const field of required) {
            if (data[field] === undefined) {
                throw new HttpError(400, `${field} is required`);
            }
        }
    }

    for (const field of Object.keys(data)) {
        if (!allowed.includes(field)) {
            throw new HttpError(400, `Invalid field: ${field}`);
        }
    }

    for (const field of ['title', 'artist', 'genre']) {
        if (data[field] !== undefined) {
            if (typeof data[field] !== 'string' || !data[field].trim()) {
                throw new HttpError(400, `Invalid ${field}`);
            }

            result[field] = data[field].trim();
        }
    }

    if (data.price !== undefined) {
        result.price = normalizeMoney(data.price, 'price');
    }

    if (data.condition !== undefined) {
        if (!conditions.includes(data.condition)) {
            throw new HttpError(400, 'Invalid condition');
        }

        result.condition = data.condition;
    }

    if (data.year !== undefined) {
        if (!Number.isInteger(data.year) ||
            data.year < 1900 ||
            data.year > new Date().getFullYear()) {
            throw new HttpError(400, 'Invalid year');
        }

        result.year = data.year;
    }

    if (data.description !== undefined) {
        if (typeof data.description !== 'string') {
            throw new HttpError(400, 'Invalid description');
        }

        result.description = data.description.trim();
    }

    if (partial && Object.keys(result).length === 0) {
        throw new HttpError(400, 'No fields to update');
    }

    return result;
}

function checkId(id) {
    if (!mongoose.isObjectIdOrHexString(id)) {
        throw new HttpError(400, 'Invalid record ID');
    }
}

function checkSeller(sellerId) {
    if (!sellerId || !mongoose.isObjectIdOrHexString(sellerId)) {
        throw new HttpError(401, 'Authentication required');
    }
}

async function list(filters = {}) {
    const { query, sort, page, limit, skip } = buildFilters(filters);

    const [records, total] = await Promise.all([
        Record.find(query)
            .select(publicFields)
            .sort(sort)
            .skip(skip)
            .limit(limit),
        Record.countDocuments(query)
    ]);

    return { records, total, page, limit };
}

async function getOne(id) {
    checkId(id);

    const record = await Record.findOne({
        _id: id,
        isHidden: false
    }).select(publicFields);

    if (!record) {
        throw new HttpError(404, 'Record not found');
    }

    return record;
}

async function getOwned(id, sellerId) {
    checkSeller(sellerId);
    checkId(id);

    const record = await Record.findById(id);

    if (!record) {
        throw new HttpError(404, 'Record not found');
    }

    if (String(record.seller) !== String(sellerId)) {
        throw new HttpError(403, 'Access denied');
    }

    if (record.status === 'sold') {
        throw new HttpError(409, 'Record already sold');
    }

    return record;
}

async function create(data, sellerId) {
    checkSeller(sellerId);

    const record = await Record.create({
        ...validate(data),
        seller: sellerId
    });

    return getOne(record._id);
}

async function update(id, data, sellerId) {
    await getOwned(id, sellerId);

    const record = await Record.findOneAndUpdate(
        {
            _id: id,
            seller: sellerId,
            status: 'for_sale'
        },
        { $set: validate(data, true) },
        { returnDocument: 'after', runValidators: true }
    ).select(publicFields);

    if (!record) {
        throw new HttpError(409, 'Record cannot be updated');
    }

    return record;
}

async function remove(id, sellerId) {
    await getOwned(id, sellerId);

    const removed = await Record.findOneAndDelete({
        _id: id,
        seller: sellerId,
        status: 'for_sale',
        offers: { $size: 0 }
    });

    if (!removed) {
        throw new HttpError(409, 'Record cannot be deleted');
    }

    await removeCoverFile(removed.coverImage);
    // The record is already deleted. Cleanup must not report a false deletion failure.
    try {
        await Wishlist.deleteMany({ recordId: removed._id });
    } catch (error) {
        console.error('Wishlist cleanup failed:', error.message);
    }
}

module.exports = { list, getOne, create, update, remove };
