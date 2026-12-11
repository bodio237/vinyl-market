const mongoose = require('mongoose');
const Record = require('../models/Record');
const { HttpError } = require('../middlewares/errors');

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
        if (typeof data.price !== 'number' ||
            !Number.isFinite(data.price) ||
            data.price < 0.01 ||
            Math.abs(data.price * 100 - Math.round(data.price * 100)) > 1e-8) {
            throw new HttpError(400, 'Invalid price');
        }

        result.price = data.price;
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
    const query = { isHidden: false };

    if (filters.genre !== undefined) {
        if (typeof filters.genre !== 'string' || !filters.genre.trim()) {
            throw new HttpError(400, 'Invalid genre');
        }

        const genre = filters.genre.trim()
            .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

        query.genre = new RegExp(`^${genre}$`, 'i');
    }

    if (filters.maxPrice !== undefined) {
        const price = Number(filters.maxPrice);

        if (typeof filters.maxPrice !== 'string' ||
            !filters.maxPrice.trim() ||
            !Number.isFinite(price) || price < 0) {
            throw new HttpError(400, 'Invalid maximum price');
        }

        query.price = { $lte: price };
    }

    return Record.find(query).select(publicFields);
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

    const result = await Record.deleteOne({
        _id: id,
        seller: sellerId,
        status: 'for_sale',
        offers: { $size: 0 }
    });

    if (result.deletedCount === 0) {
        throw new HttpError(409, 'Record cannot be deleted');
    }
}

module.exports = { list, getOne, create, update, remove };
