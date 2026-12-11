const mongoose = require('mongoose');
const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const Record = require('../models/Record');
const buildFilters = require('./record.filters');
const { HttpError } = require('../middlewares/errors');

const uploadDir = path.resolve(
    process.env.UPLOAD_DIR || path.join(__dirname, '../uploads')
);

function checkUser(userId) {
    if (!mongoose.isObjectIdOrHexString(userId)) {
        throw new HttpError(401, 'Authentication required');
    }
}

async function mine(userId, filters = {}) {
    checkUser(userId);

    const { query, sort, page, limit, skip } = buildFilters(filters);

    delete query.isHidden;
    query.seller = userId;

    const [records, total] = await Promise.all([
        Record.find(query)
            .select('-offers -acceptedOfferId -__v')
            .sort(sort)
            .skip(skip)
            .limit(limit),
        Record.countDocuments(query)
    ]);

    return { records, total, page, limit };
}

function imageExtension(buffer) {
    if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
        throw new HttpError(400, 'Invalid image');
    }

    if (buffer[0] === 255 &&
        buffer[1] === 216 &&
        buffer[2] === 255) {
        return 'jpg';
    }

    if (buffer.subarray(0, 8).equals(
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
    )) {
        return 'png';
    }

    if (buffer.toString('ascii', 0, 4) === 'RIFF' &&
        buffer.toString('ascii', 8, 12) === 'WEBP') {
        return 'webp';
    }

    throw new HttpError(400, 'Unsupported image format');
}

function validFilename(filename) {
    return /^[a-f0-9-]{36}\.(jpg|png|webp)$/.test(filename);
}

async function saveCover(recordId, userId, file) {
    checkUser(userId);

    if (!mongoose.isObjectIdOrHexString(recordId)) {
        throw new HttpError(400, 'Invalid record ID');
    }

    const record = await Record.findById(recordId);

    if (!record) {
        throw new HttpError(404, 'Record not found');
    }

    if (String(record.seller) !== String(userId)) {
        throw new HttpError(403, 'Access denied');
    }

    if (record.status !== 'for_sale' || record.isHidden) {
        throw new HttpError(409, 'Record cannot be updated');
    }

    if (!file || !Buffer.isBuffer(file.buffer)) {
        throw new HttpError(400, 'Cover image required');
    }

    if (file.buffer.length > 5 * 1024 * 1024) {
        throw new HttpError(413, 'Image too large');
    }

    const extension = imageExtension(file.buffer);
    const filename = `${randomUUID()}.${extension}`;
    const destination = path.join(uploadDir, filename);
    const coverImage = `/uploads/${filename}`;

    await fs.mkdir(uploadDir, { recursive: true });
    await fs.writeFile(destination, file.buffer, { flag: 'wx' });

    const previous = await Record.findOneAndUpdate(
        {
            _id: recordId,
            seller: userId,
            status: 'for_sale',
            isHidden: false
        },
        { $set: { coverImage } },
        { returnDocument: 'before', runValidators: true }
    );

    if (!previous) {
        await fs.unlink(destination);
        throw new HttpError(409, 'Record cannot be updated');
    }

    if (previous.coverImage?.startsWith('/uploads/')) {
        const oldFilename = previous.coverImage.slice(9);

        if (validFilename(oldFilename)) {
            await fs.unlink(
                path.join(uploadDir, oldFilename)
            ).catch(() => {});
        }
    }

    return {
        recordId: String(recordId),
        coverImage
    };
}

async function getCover(filename) {
    if (!validFilename(filename)) {
        throw new HttpError(404, 'Image not found');
    }

    const record = await Record.exists({
        coverImage: `/uploads/${filename}`,
        isHidden: false
    });

    if (!record) {
        throw new HttpError(404, 'Image not found');
    }

    const destination = path.join(uploadDir, filename);

    try {
        await fs.access(destination);
    } catch {
        throw new HttpError(404, 'Image not found');
    }

    return destination;
}

module.exports = { mine, saveCover, getCover };
