const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const Record = require('../models/Record');
const records = require('../services/record.service');
const offers = require('../services/offer.service');

const dbName = 'vinylmarket_test_limits_' +
    require('node:crypto').randomUUID();

const newId = () => new mongoose.Types.ObjectId();

test.before(async () => {
    await mongoose.connect(
        process.env.TEST_MONGO_URL || 'mongodb://127.0.0.1:27017',
        { dbName, serverSelectionTimeoutMS: 5000 }
    );
});

test.after(async () => {
    try {
        if (mongoose.connection.name === dbName) {
            await mongoose.connection.dropDatabase();
        }
    } finally {
        await mongoose.disconnect();
    }
});

async function createRecord(seller) {
    return records.create({
        title: 'Offer Limits Test',
        artist: 'Test Artist',
        genre: 'Rock',
        condition: 'NM',
        price: 50
    }, seller);
}

test('Only one pending offer per buyer is allowed', async () => {
    const seller = newId();
    const buyer = newId();
    const record = await createRecord(seller);

    await offers.create(record._id, buyer, { amount: 35 });

    await assert.rejects(
        offers.create(record._id, buyer, { amount: 40 }),
        { status: 409 }
    );

    const stored = await Record.findById(record._id);
    assert.equal(stored.offers.length, 1);
});

test('Buyer can submit another offer after rejection', async () => {
    const seller = newId();
    const buyer = newId();
    const record = await createRecord(seller);

    const first = await offers.create(
        record._id, buyer, { amount: 30 }
    );

    await offers.reject(first.offerId, seller);

    const second = await offers.create(
        record._id, buyer, { amount: 40 }
    );

    assert.equal(second.status, 'pending');

    const stored = await Record.findById(record._id);
    assert.equal(stored.offers.length, 2);
    assert.equal(stored.offers[0].status, 'rejected');
});

test('Concurrent offers from the same buyer are blocked', async () => {
    const seller = newId();
    const buyer = newId();
    const record = await createRecord(seller);

    const results = await Promise.allSettled(
        Array.from({ length: 10 }, () =>
            offers.create(record._id, buyer, { amount: 35 })
        )
    );

    assert.equal(
        results.filter(r => r.status === 'fulfilled').length,
        1
    );

    const rejected = results.filter(r => r.status === 'rejected');

    assert.equal(rejected.length, 9);
    assert.ok(rejected.every(r => r.reason.status === 409));

    const stored = await Record.findById(record._id);
    assert.equal(stored.offers.length, 1);
});

test('Maximum of 50 offers is enforced atomically', async () => {
    const seller = newId();
    const record = await createRecord(seller);

    for (let i = 0; i < 49; i++) {
        await offers.create(
            record._id, newId(), { amount: 30 }
        );
    }

    const results = await Promise.allSettled([
        offers.create(record._id, newId(), { amount: 35 }),
        offers.create(record._id, newId(), { amount: 40 })
    ]);

    assert.equal(
        results.filter(r => r.status === 'fulfilled').length,
        1
    );

    const failed = results.find(r => r.status === 'rejected');
    assert.equal(failed.reason.status, 409);

    const stored = await Record.findById(record._id);
    assert.equal(stored.offers.length, 50);

    await assert.rejects(
        offers.create(record._id, newId(), { amount: 45 }),
        { status: 409 }
    );
});
