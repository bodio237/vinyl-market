const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/user.model');
const Record = require('../models/Record');
const { seedDemo, DEMO_PASSWORD, SELLER, BUYER, RECORDS } = require('../scripts/seed');
const dbName = 'vm_seed_' + require('node:crypto').randomBytes(16).toString('hex');

test.before(async () => {
    await mongoose.connect(process.env.TEST_MONGO_URL || 'mongodb://127.0.0.1:27017', {
        dbName, serverSelectionTimeoutMS: 5000
    });
});
test.after(async () => {
    try {
        if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
    } finally {
        await mongoose.disconnect();
    }
});

test('Demo seed creates real users and preserves legacy record ownership', async () => {
    // Simulate an existing listing from the old seed with its original seller ID.
    await Record.create({ ...RECORDS[0], price: 32 });
    const accounts = await seedDemo();
    assert.equal(accounts.length, 2);
    assert.ok(accounts.every(account => account.demoPasswordValid));
    assert.equal(await User.countDocuments(), 2);
    assert.equal(await Record.countDocuments(), 4);
    const listings = await Record.find();
    for (const listing of listings) assert.ok(await User.exists({ _id: listing.seller }));
    assert.equal((await Record.findById(RECORDS[0]._id)).price, 32);
    const seller = await User.findById(SELLER._id).select('+passwordHash');
    assert.equal(seller.role, 'user');
    assert.ok(await bcrypt.compare(DEMO_PASSWORD, seller.passwordHash));
    assert.notEqual(seller.passwordHash, DEMO_PASSWORD);
    const withOffer = await Record.findById(RECORDS[1]._id);
    assert.equal(withOffer.offers.length, 1);
    assert.equal(String(withOffer.offers[0].buyer), BUYER._id);
    assert.equal(withOffer.offers[0].status, 'pending');
});

test('Repeated seed preserves changed prices, passwords and offer history', async () => {
    await seedDemo();
    const before = await Record.findById(RECORDS[1]._id);
    const originalOfferId = before.offers[0]._id;
    await Record.updateOne({ _id: before._id }, { $set: { price: 47, 'offers.0.status': 'rejected' } });
    const newHash = await bcrypt.hash('ChangedDemoPassword!', 4);
    await User.updateOne({ _id: SELLER._id }, { $set: { passwordHash: newHash } });
    const accounts = await seedDemo();
    assert.equal(accounts.find(a => a.email === SELLER.email).demoPasswordValid, false);
    assert.equal(await User.countDocuments(), 2);
    assert.equal(await Record.countDocuments(), 4);
    const after = await Record.findById(before._id);
    assert.equal(after.price, 47);
    assert.equal(after.offers.length, 1);
    assert.equal(String(after.offers[0]._id), String(originalOfferId));
    assert.equal(after.offers[0].status, 'rejected');
    assert.equal((await User.findById(SELLER._id).select('+passwordHash')).passwordHash, newHash);
});

test('Demo seed refuses to overwrite a conflicting account', async () => {
    await User.updateOne({ _id: SELLER._id }, { $set: { role: 'admin' } });
    await assert.rejects(seedDemo(), /Demo ID collision/);
    assert.equal((await User.findById(SELLER._id)).role, 'admin');
});
