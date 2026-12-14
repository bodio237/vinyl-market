const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { randomUUID } = require('node:crypto');
const Record = require('../models/Record');
const User = require('../models/user.model');

const requiredRecordKeys = [
    { seller: 1, createdAt: -1 },
    { 'offers.buyer': 1 },
    { 'offers._id': 1 },
    { artist: 1 }
];
const sameKey = (actual, expected) =>
    JSON.stringify(Object.entries(actual)) === JSON.stringify(Object.entries(expected));

function assertKey(indexes, key) {
    assert.ok(indexes.some(index => sameKey(index, key)),
        'Missing index: ' + JSON.stringify(key));
}

test('Record schema declares catalogue and offer lookup indexes', () => {
    const keys = Record.schema.indexes().map(([key]) => key);
    for (const key of requiredRecordKeys) assertKey(keys, key);
    assertKey(keys, { title: 'text', artist: 'text', description: 'text' });
});

test('MongoDB creates lookup indexes and preserves existing text and unique indexes', async () => {
    const dbName = 'vinylmarket_test_idx_' + randomUUID();
    try {
        await mongoose.connect(
            process.env.TEST_MONGO_URL || 'mongodb://127.0.0.1:27017',
            { dbName, serverSelectionTimeoutMS: 5000 }
        );
        await Promise.all([Record.init(), User.init()]);
        const recordIndexes = await Record.collection.listIndexes().toArray();
        const userIndexes = await User.collection.listIndexes().toArray();
        for (const key of requiredRecordKeys) {
            assertKey(recordIndexes.map(index => index.key), key);
        }
        const text = recordIndexes.find(index => index.name === 'record_text');
        assert.ok(text, 'Missing record_text index');
        for (const field of ['title', 'artist', 'description']) {
            assert.ok(text.weights && text.weights[field] > 0, 'Missing text field: ' + field);
        }
        for (const field of ['username', 'email']) {
            assert.ok(userIndexes.some(index => index.unique === true && sameKey(index.key, { [field]: 1 })),
                'Missing unique User index: ' + field);
        }
    } finally {
        try {
            if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
        } finally {
            await mongoose.disconnect();
        }
    }
});
