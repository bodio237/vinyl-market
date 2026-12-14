const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { randomUUID } = require('node:crypto');
const mongoose = require('mongoose');

const tempRoot = require('node:fs').mkdtempSync(path.join(os.tmpdir(), 'vinyl-cover-cleanup-'));
const previousUploadDir = process.env.UPLOAD_DIR;
process.env.UPLOAD_DIR = path.join(tempRoot, 'uploads');
const Record = require('../models/Record');
const records = require('../services/record.service');
const offers = require('../services/offer.service');
const media = require('../services/record.media.service');
const dbName = 'vinyl_test_cleanup_' + randomUUID();
const newId = () => new mongoose.Types.ObjectId();

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAALElEQVR4nO3NMQEAMAjAsDFx3GhCOSbgSwU0Udnvsn96BwAAAAAAAAAAAIsN0ZABWCPvov4AAAAASUVORK5CYII=', 'base64');

test.before(async () => {
    await fs.mkdir(process.env.UPLOAD_DIR, { recursive: true });
    await mongoose.connect(process.env.TEST_MONGO_URL || 'mongodb://127.0.0.1:27017', {
        dbName, serverSelectionTimeoutMS: 5000
    });
});

test.after(async () => {
    try {
        if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
    } finally {
        try {
            await mongoose.disconnect();
        } finally {
            await fs.rm(tempRoot, { recursive: true, force: true });
            if (previousUploadDir === undefined) delete process.env.UPLOAD_DIR;
            else process.env.UPLOAD_DIR = previousUploadDir;
        }
    }
});

async function fixture() {
    const seller = newId();
    const record = await records.create({
        title: 'Cover cleanup test', artist: 'Test Artist', genre: 'Rock',
        condition: 'NM', price: 40
    }, seller);
    await media.saveCover(record._id, seller, {
        buffer: png, mimetype: 'image/png', originalname: 'cover.png', size: png.length
    });
    const stored = await Record.findById(record._id);
    assert.match(stored.coverImage, /^\/uploads\//);
    const file = path.join(process.env.UPLOAD_DIR, path.basename(stored.coverImage));
    await fs.access(file);
    return { seller, record, file };
}

async function assertPreserved(record, file) {
    assert.ok(await Record.exists({ _id: record._id }));
    await fs.access(file);
}

test('Deleting a record removes its uploaded cover', async () => {
    const { seller, record, file } = await fixture();
    await records.remove(record._id, seller);
    assert.equal(await Record.exists({ _id: record._id }), null);
    await assert.rejects(fs.access(file), { code: 'ENOENT' });
});

test('Forbidden deletion preserves the record and cover', async () => {
    const { record, file } = await fixture();
    await assert.rejects(records.remove(record._id, newId()), { status: 403 });
    await assertPreserved(record, file);
});

test('Sold record deletion preserves the cover', async () => {
    const { seller, record, file } = await fixture();
    const offer = await offers.create(record._id, newId(), { amount: 35 });
    await offers.accept(offer.offerId, seller);
    await assert.rejects(records.remove(record._id, seller), { status: 409 });
    await assertPreserved(record, file);
});

test('Record with an offer cannot be deleted with its cover', async () => {
    const { seller, record, file } = await fixture();
    const offer = await offers.create(record._id, newId(), { amount: 35 });
    await assert.rejects(records.remove(record._id, seller), { status: 409 });
    await offers.reject(offer.offerId, seller);
    await assert.rejects(records.remove(record._id, seller), { status: 409 });
    await assertPreserved(record, file);
});

test('Missing cover does not prevent record deletion', async () => {
    const { seller, record, file } = await fixture();
    await fs.unlink(file);
    await records.remove(record._id, seller);
    assert.equal(await Record.exists({ _id: record._id }), null);
});

test('Invalid stored cover paths cannot delete files outside uploads', async () => {
    const { seller, record } = await fixture();
    const outsideName = randomUUID() + '.png';
    const outside = path.join(tempRoot, outsideName);
    await fs.writeFile(outside, 'must survive');
    await Record.updateOne({ _id: record._id }, {
        $set: { coverImage: '/uploads/../' + outsideName }
    });
    await records.remove(record._id, seller);
    assert.equal(await Record.exists({ _id: record._id }), null);
    assert.equal(await fs.readFile(outside, 'utf8'), 'must survive');
});
