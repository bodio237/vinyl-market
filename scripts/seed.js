const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/user.model');
const Record = require('../models/Record');

// Public demo credentials: never use these accounts in a real deployment.
const DEMO_PASSWORD = 'VinylDemo2026!';
const SELLER = { _id: '000000000000000000000001', username: 'demo_seller', email: 'seller@vinylmarket.example' };
const BUYER = { _id: '000000000000000000000002', username: 'demo_buyer', email: 'buyer@vinylmarket.example' };
const OFFER_ID = '000000000000000000000201';
const RECORDS = [
    { _id: '000000000000000000000101', title: 'Thriller', artist: 'Michael Jackson', genre: 'Pop', year: 1982, condition: 'VG+', price: 30, seller: SELLER._id },
    { _id: '000000000000000000000102', title: 'Kind of Blue', artist: 'Miles Davis', genre: 'Jazz', year: 1959, condition: 'NM', price: 45, seller: SELLER._id },
    { _id: '000000000000000000000103', title: 'Abbey Road', artist: 'The Beatles', genre: 'Rock', year: 1969, condition: 'NM', price: 40, seller: SELLER._id },
    { _id: '000000000000000000000104', title: 'Rumours', artist: 'Fleetwood Mac', genre: 'Rock', year: 1977, condition: 'VG+', price: 35, seller: BUYER._id }
];

async function checkAccount(spec) {
    const existing = await User.findById(spec._id).select('+passwordHash');
    if (existing && (existing.email !== spec.email || existing.role !== 'user')) {
        throw new Error(`Demo ID collision: ${spec._id}. No account will be overwritten.`);
    }
    if (!existing && await User.exists({ $or: [{ email: spec.email }, { username: spec.username }] })) {
        throw new Error(`Demo account collision: ${spec.email}. No account will be overwritten.`);
    }
    return existing;
}

async function seedDemo() {
    await Promise.all([User.init(), Record.init()]);
    const specs = [SELLER, BUYER];
    const existing = await Promise.all(specs.map(checkAccount));
    const accounts = [];
    for (let i = 0; i < specs.length; i++) {
        const spec = specs[i];
        const user = existing[i] || await User.create({
            ...spec,
            passwordHash: await bcrypt.hash(DEMO_PASSWORD, 12),
            role: 'user'
        });
        accounts.push({ email: user.email, demoPasswordValid: await bcrypt.compare(DEMO_PASSWORD, user.passwordHash) });
    }

    // Preserve the original three record IDs and their legacy seller ID.
    // Never overwrite an existing record, its price, cover or offers.
    for (const data of RECORDS) {
        if (!await Record.exists({ _id: data._id })) {
            await Record.create(data);
        }
    }

    // A single initial pending offer on an untouched demo listing.
    // No event is published for this fixture; existing history is preserved.
    const now = new Date();
    await Record.findOneAndUpdate({
        _id: RECORDS[1]._id,
        seller: SELLER._id,
        status: 'for_sale',
        isHidden: false,
        offers: { $size: 0 }
    }, {
        $push: { offers: {
            _id: OFFER_ID,
            buyer: BUYER._id,
            amount: 40,
            status: 'pending',
            createdAt: now,
            updatedAt: now
        } }
    }, { runValidators: true });

    return accounts;
}

async function main() {
    if (process.env.NODE_ENV === 'production' && !process.argv.includes('--demo')) {
        throw new Error('Public demo accounts are disabled in production. For the local Docker demo only, pass --demo.');
    }
    if (!process.env.MONGO_URL) throw new Error('MONGO_URL is required');
    try {
        await mongoose.connect(process.env.MONGO_URL);
        const accounts = await seedDemo();
        console.log('Demo seed completed. Existing records and passwords were preserved.');
        for (const account of accounts) {
            console.log(account.email + ': ' + (account.demoPasswordValid ? DEMO_PASSWORD : 'existing password preserved (demo password does not match)'));
        }
        console.log('Public demo credentials only; never use them in a real deployment.');
    } finally {
        await mongoose.disconnect();
    }
}

if (require.main === module) {
    main().catch(error => {
        console.error('Seed failed:', error.message);
        process.exitCode = 1;
    });
}

module.exports = { seedDemo, DEMO_PASSWORD, SELLER, BUYER, RECORDS };
