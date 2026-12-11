const Record = require('../models/Record');
const { HttpError } = require('../middlewares/errors');

const conditions = ['M', 'NM', 'VG+', 'VG', 'G'];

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
            !Number.isFinite(data.price) || data.price <= 0) {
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

function list(filters = {}) {
    let records = Record.findAll();

    if (filters.genre !== undefined) {
        if (typeof filters.genre !== 'string' || !filters.genre.trim()) {
            throw new HttpError(400, 'Invalid genre');
        }

        records = records.filter(r =>
            r.genre.toLowerCase() === filters.genre.trim().toLowerCase()
        );
    }

    if (filters.maxPrice !== undefined) {
        const price = Number(filters.maxPrice);

        if (typeof filters.maxPrice !== 'string' ||
            !filters.maxPrice.trim() ||
            !Number.isFinite(price) || price < 0) {
            throw new HttpError(400, 'Invalid maximum price');
        }

        records = records.filter(r => r.price <= price);
    }

    return records;
}

function getOne(id) {
    const record = Record.findById(id);

    if (!record) {
        throw new HttpError(404, 'Record not found');
    }

    return record;
}

function create(data) {
    return Record.create(validate(data));
}

function update(id, data) {
    const record = getOne(id);

    if (record.status === 'sold') {
        throw new HttpError(409, 'Record already sold');
    }

    return Record.update(id, validate(data, true));
}

function remove(id) {
    const record = getOne(id);

    if (record.status === 'sold') {
        throw new HttpError(409, 'Record already sold');
    }

    Record.remove(id);
}

module.exports = { list, getOne, create, update, remove };
