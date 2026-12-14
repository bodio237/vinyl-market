const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const mongoose = require('mongoose');

const Record = require('../models/Record');
const records = require('../services/record.service');
const offers = require('../services/offer.service');
const eventBus = require('../events/eventBus');

const dbName = 'vinylmarket_test_' + randomUUID().replace(/-/g, '');

const seller = new mongoose.Types.ObjectId().toString();
const buyerA = new mongoose.Types.ObjectId().toString();
const buyerB = new mongoose.Types.ObjectId().toString();
const buyerC = new mongoose.Types.ObjectId().toString();

function recordData() {
    return {
        title: 'Test Vinyl',
        artist: 'Test Artist',
        genre: 'Jazz',
        year: 2000,
        condition: 'NM',
        price: 45
    };
}

before(async () => {
    await mongoose.connect(process.env.TEST_MONGO_URL || 'mongodb://127.0.0.1:27017', {
        dbName
    });
});

after(async () => {
    try {
        if (mongoose.connection.readyState === 1 &&
            mongoose.connection.name === dbName) {
            await mongoose.connection.dropDatabase();
        }
    } finally {
        await mongoose.disconnect();
    }
});

test('Create, read, update and delete a record', async () => {
    const record = await records.create(recordData(), seller);

    assert.equal(record.title, 'Test Vinyl');
    assert.equal(record.status, 'for_sale');

    const found = await records.getOne(record._id);
    assert.equal(found.price, 45);

    const updated = await records.update(
        record._id,
        { price: 40 },
        seller
    );

    assert.equal(updated.price, 40);

    await records.remove(record._id, seller);

    await assert.rejects(
        records.getOne(record._id),
        { status: 404 }
    );
});

test('Only the owner can modify or delete a record', async () => {
    const record = await records.create(recordData(), seller);

    await assert.rejects(
        records.update(record._id, { price: 30 }, buyerA),
        { status: 403 }
    );

    await assert.rejects(
        records.remove(record._id, buyerA),
        { status: 403 }
    );

    await assert.rejects(
        records.create(recordData()),
        { status: 401 }
    );
});

test('Search and combined filters', async () => {
    const record = await records.create({
        ...recordData(),
        title: 'Jazz Collection'
    }, seller);

    const result = await records.list({
        search: 'Collection',
        genre: 'Jazz',
        maxPrice: '50'
    });

    assert.equal(result.total, 1);
    assert.equal(
        String(result.records[0]._id),
        String(record._id)
    );
});

test('Invalid offers are rejected', async () => {
    const record = await records.create(recordData(), seller);

    await assert.rejects(
        offers.create(record._id, seller, { amount: 40 }),
        { status: 403 }
    );

    await assert.rejects(
        offers.create(record._id, buyerA, { amount: -10 }),
        { status: 400 }
    );

    await assert.rejects(
        offers.create(record._id, buyerA, { amount: 20.999 }),
        { status: 400 }
    );
});

test('Create and consult offers', async () => {
    const record = await records.create(recordData(), seller);

    const offer = await offers.create(
        record._id,
        buyerA,
        { amount: 40 }
    );

    assert.equal(offer.status, 'pending');

    const sent = await offers.sent(buyerA);
    const received = await offers.received(seller);

    assert.ok(sent.some(o => o.offerId === offer.offerId));
    assert.ok(received.some(o => o.offerId === offer.offerId));

    const unrelated = await offers.sent(buyerB);

    assert.ok(
        !unrelated.some(o => o.offerId === offer.offerId)
    );

    const publicRecord = await records.getOne(record._id);
    assert.equal(publicRecord.offers, undefined);

    await assert.rejects(
        offers.accept(offer.offerId, buyerA),
        { status: 403 }
    );
});

test('Reject an offer without selling the record', async () => {
    const record = await records.create(recordData(), seller);

    const offer = await offers.create(
        record._id,
        buyerA,
        { amount: 35 }
    );

    const rejected = await offers.reject(offer.offerId, seller);

    assert.equal(rejected.status, 'rejected');

    const updated = await Record.findById(record._id);

    assert.equal(updated.status, 'for_sale');
});

test('Concurrent acceptance cannot cause a double sale', async () => {
    const record = await records.create(recordData(), seller);

    const events = [];

    function listener(payload) {
        events.push(payload);
    }

    eventBus.on('offer.created', listener);
    eventBus.on('offer.accepted', listener);
    eventBus.on('offer.rejected', listener);

    try {
        const first = await offers.create(
            record._id,
            buyerA,
            { amount: 40 }
        );

        const second = await offers.create(
            record._id,
            buyerB,
            { amount: 42 }
        );

        const results = await Promise.allSettled([
            offers.accept(first.offerId, seller),
            offers.accept(second.offerId, seller)
        ]);

        const successful = results.filter(
            result => result.status === 'fulfilled'
        );

        const failed = results.filter(
            result => result.status === 'rejected'
        );

        assert.equal(successful.length, 1);
        assert.equal(failed.length, 1);
        assert.equal(failed[0].reason.status, 409);

        const sold = await Record.findById(record._id);

        assert.equal(sold.status, 'sold');

        assert.equal(
            sold.offers.filter(o => o.status === 'accepted').length,
            1
        );

        assert.equal(
            sold.offers.filter(o => o.status === 'rejected').length,
            1
        );

        assert.equal(
            String(sold.acceptedOfferId),
            successful[0].value.offerId
        );

        assert.equal(
            events.filter(e => e.type === 'offer.created').length,
            2
        );

        assert.equal(
            events.filter(e => e.type === 'offer.accepted').length,
            1
        );

        assert.equal(
            events.filter(e => e.type === 'offer.rejected').length,
            1
        );

        await assert.rejects(
            offers.create(record._id, buyerC, { amount: 45 }),
            { status: 409 }
        );

        await assert.rejects(
            records.update(record._id, { price: 50 }, seller),
            { status: 409 }
        );

        await assert.rejects(
            records.remove(record._id, seller),
            { status: 409 }
        );
    } finally {
        eventBus.off('offer.created', listener);
        eventBus.off('offer.accepted', listener);
        eventBus.off('offer.rejected', listener);
    }
});
