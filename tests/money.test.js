const test = require('node:test');
const assert = require('node:assert/strict');

const {
    normalizeMoney,
    readPrice,
    MAX_AMOUNT
} = require('../utils/money');

const buildFilters = require('../services/record.filters');

test('Valid amounts are accepted and normalized', () => {
    assert.equal(normalizeMoney(45), 45);
    assert.equal(normalizeMoney(45.50), 45.50);
    assert.equal(normalizeMoney(0.01), 0.01);
    assert.equal(normalizeMoney(MAX_AMOUNT), MAX_AMOUNT);
    assert.equal(normalizeMoney(0.1 + 0.2), 0.30);
});

test('Invalid amounts are rejected', () => {
    const invalid = [
        0, -10, 20.999, '45', NaN,
        Infinity, null, {}, 10000.01, 9e15
    ];

    for (const value of invalid) {
        assert.throws(
            () => normalizeMoney(value),
            { status: 400 }
        );
    }
});

test('Price filters support zero and valid decimals', () => {
    assert.equal(readPrice('0', 'minPrice'), 0);
    assert.equal(readPrice('45.50', 'maxPrice'), 45.5);

    for (const value of ['-1', 'abc', '20.999', '10001', '1e3']) {
        assert.throws(
            () => readPrice(value, 'minPrice'),
            { status: 400 }
        );
    }
});

test('Invalid price ranges are rejected', () => {
    assert.throws(
        () => buildFilters({ minPrice: '50', maxPrice: '20' }),
        { status: 400 }
    );

    const result = buildFilters({
        minPrice: '0',
        maxPrice: '10000'
    });

    assert.deepEqual(result.query.price, {
        $gte: 0,
        $lte: 10000
    });
});

test('Record and offer amounts are normalized in MongoDB', async () => {
    const mongoose = require('mongoose');
    const records = require('../services/record.service');
    const offers = require('../services/offer.service');

    const dbName = 'vinylmarket_test_money_' + require('node:crypto').randomUUID();

    try {
        await mongoose.connect(
            process.env.TEST_MONGO_URL || 'mongodb://127.0.0.1:27017',
            { dbName, serverSelectionTimeoutMS: 5000 }
        );

        const seller = new mongoose.Types.ObjectId();
        const buyer = new mongoose.Types.ObjectId();

        const record = await records.create({
            title: 'Money Test',
            artist: 'Test Artist',
            genre: 'Rock',
            condition: 'NM',
            price: 0.1 + 0.2
        }, seller);

        assert.equal(record.price, 0.30);

        const updated = await records.update(
            record._id,
            { price: 0.2 + 0.4 },
            seller
        );

        assert.equal(updated.price, 0.60);

        const offer = await offers.create(
            record._id,
            buyer,
            { amount: 0.1 + 0.2 }
        );

        assert.equal(offer.amount, 0.30);

        const stored = await require('../models/Record').findById(record._id);

        assert.equal(stored.price, 0.60);
        assert.equal(stored.offers[0].amount, 0.30);
    } finally {
        try {
            if (mongoose.connection.name === dbName) {
                await mongoose.connection.dropDatabase();
            }
        } finally {
            await mongoose.disconnect();
        }
    }
});
