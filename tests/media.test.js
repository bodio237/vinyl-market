const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const dbName = 'vinylmarket_test_' + randomUUID().replace(/-/g, '');

const uploadDir = path.join(os.tmpdir(), dbName);

process.env.UPLOAD_DIR = uploadDir;

const Record = require('../models/Record');
const records = require('../services/record.service');
const media = require('../services/record.media.service');

const seller = new mongoose.Types.ObjectId().toString();
const otherUser = new mongoose.Types.ObjectId().toString();

const image = {
    buffer: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR1sAAAAASUVORK5CYII=',
        'base64'
    )
};

function recordData(title = 'Test Cover') {
    return {
        title,
        artist: 'Test Artist',
        genre: 'Rock',
        condition: 'NM',
        year: 2000,
        price: 30
    };
}

before(async () => {
    await mongoose.connect(process.env.TEST_MONGO_URL || 'mongodb://127.0.0.1:27017', {
        dbName
    });

    await Record.init();
});

after(async () => {
    try {
        if (mongoose.connection.readyState === 1 &&
            mongoose.connection.name === dbName) {
            await mongoose.connection.dropDatabase();
        }
    } finally {
        await mongoose.disconnect();

        await fs.rm(uploadDir, {
            recursive: true,
            force: true
        });
    }
});

test('Users can only list their own records', async () => {
    const own = await records.create(
        recordData('My Vinyl'),
        seller
    );

    const other = await records.create(
        recordData('Other Vinyl'),
        otherUser
    );

    const result = await media.mine(seller);

    assert.ok(result.records.some(
        record => String(record._id) === String(own._id)
    ));

    assert.ok(!result.records.some(
        record => String(record._id) === String(other._id)
    ));

    await assert.rejects(
        media.mine(undefined),
        { status: 401 }
    );
});

test('Owner can upload and retrieve a cover', async () => {
    const record = await records.create(recordData(), seller);

    const result = await media.saveCover(
        record._id,
        seller,
        image
    );

    assert.ok(result.coverImage.startsWith('/uploads/'));

    const filename = path.basename(result.coverImage);
    const destination = await media.getCover(filename);

    const content = await fs.readFile(destination);

    assert.deepEqual(content, image.buffer);

    const updated = await Record.findById(record._id);

    assert.equal(updated.coverImage, result.coverImage);
});

test('Another user cannot modify a cover', async () => {
    const record = await records.create(recordData(), seller);

    await assert.rejects(
        media.saveCover(record._id, otherUser, image),
        { status: 403 }
    );

    await assert.rejects(
        media.saveCover(record._id, undefined, image),
        { status: 401 }
    );
});

test('Invalid and oversized images are rejected', async () => {
    const record = await records.create(recordData(), seller);

    await assert.rejects(
        media.saveCover(record._id, seller, {
            buffer: Buffer.from('This is not an image')
        }),
        { status: 400 }
    );

    await assert.rejects(
        media.saveCover(record._id, seller, {
            buffer: Buffer.alloc(6 * 1024 * 1024)
        }),
        { status: 413 }
    );
});

test('Replacing a cover removes the previous file', async () => {
    const record = await records.create(recordData(), seller);

    const first = await media.saveCover(
        record._id, seller, image
    );

    const second = await media.saveCover(
        record._id, seller, image
    );

    assert.notEqual(first.coverImage, second.coverImage);

    await assert.rejects(
        fs.access(path.join(
            uploadDir,
            path.basename(first.coverImage)
        )),
        { code: 'ENOENT' }
    );

    await fs.access(path.join(
        uploadDir,
        path.basename(second.coverImage)
    ));
});

test('Sold records cannot receive a new cover', async () => {
    const record = await records.create(recordData(), seller);

    await Record.findByIdAndUpdate(record._id, {
        status: 'sold'
    });

    await assert.rejects(
        media.saveCover(record._id, seller, image),
        { status: 409 }
    );
});

test('Hidden record covers are not publicly accessible', async () => {
    const record = await records.create(recordData(), seller);

    const result = await media.saveCover(
        record._id, seller, image
    );

    await Record.findByIdAndUpdate(record._id, {
        isHidden: true
    });

    await assert.rejects(
        media.getCover(path.basename(result.coverImage)),
        { status: 404 }
    );
});

test('Full-text search includes descriptions', async () => {
    const record = await records.create({
        ...recordData(),
        description: 'Limited edition collector pressing'
    }, seller);

    const result = await records.list({
        fullText: 'collector'
    });

    assert.ok(result.records.some(
        item => String(item._id) === String(record._id)
    ));
});
