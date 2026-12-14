const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');
const crypto = require('node:crypto');

const app = require('../app');
const User = require('../models/user.model');

const id = crypto.randomBytes(6).toString('hex');
const dbName = 'vinylmarket_test_' + id;

let server;
let base;

async function request(method, route, body, token) {
    const headers = {
        'Content-Type': 'application/json',
        'Connection': 'close'
    };

    if (token) {
        headers.Authorization = 'Bearer ' + token;
    }

    const response = await fetch(base + route, {
        method,
        headers,
        body: body === undefined
            ? undefined
            : JSON.stringify(body),
        signal: AbortSignal.timeout(10000)
    });

    return {
        status: response.status,
        data: response.status === 204
            ? null
            : await response.json()
    };
}

async function register(name) {
    const result = await request(
        'POST', '/api/auth/register', {
            username: name + '_' + id,
            email: name + '_' + id + '@example.com',
            password: 'VinylTest2026!'
        }
    );

    assert.equal(result.status, 201);
    return result.data;
}

async function test() {
    await mongoose.connect(
        'mongodb://127.0.0.1:27017',
        { dbName }
    );

    server = http.createServer(app);

    await new Promise(resolve =>
        server.listen(0, '127.0.0.1', resolve)
    );

    base = 'http://127.0.0.1:' + server.address().port;

    const user = await register('user');
    const other = await register('other');
    const admin = await register('admin');

    await User.updateOne(
        { _id: admin.user._id },
        { $set: { role: 'admin' } }
    );

    const records = mongoose.connection.db.collection('records');

    const inserted = await records.insertOne({
        title: 'Kind of Blue',
        artist: 'Miles Davis',
        genre: 'Jazz',
        year: 1959,
        condition: 'NM',
        price: 2500,
        seller: new mongoose.Types.ObjectId(other.user._id),
        status: 'for_sale',
        isHidden: false,
        offers: [],
        createdAt: new Date(),
        updatedAt: new Date()
    });

    const recordId = inserted.insertedId.toString();

    const wishlist = '/api/wishlist';
    const adminRoute = '/api/admin/records';

    // TEST 1 - Unauthorized access
    let r = await request('GET', wishlist);
    assert.equal(r.status, 401);
    console.log('TEST 1 - Authentication required: OK');

    // TEST 2 - Add favorite
    r = await request(
        'POST', wishlist + '/' + recordId,
        undefined, user.token
    );
    assert.equal(r.status, 201);
    console.log('TEST 2 - Add favorite: OK');

    // TEST 3 - Duplicate favorite
    r = await request(
        'POST', wishlist + '/' + recordId,
        undefined, user.token
    );
    assert.equal(r.status, 409);
    console.log('TEST 3 - Duplicate rejected: OK');

    // TEST 4 - View wishlist
    r = await request(
        'GET', wishlist, undefined, user.token
    );
    assert.equal(r.status, 200);
    assert.equal(r.data.length, 1);
    assert.equal(r.data[0].record.title, 'Kind of Blue');
    console.log('TEST 4 - View wishlist: OK');

    // TEST 5 - Wishlist privacy
    r = await request(
        'GET', wishlist, undefined, other.token
    );
    assert.equal(r.status, 200);
    assert.equal(r.data.length, 0);
    console.log('TEST 5 - Wishlist privacy: OK');

    // TEST 6 - User cannot access administration
    r = await request(
        'GET', adminRoute, undefined, user.token
    );
    assert.equal(r.status, 403);

    r = await request(
        'PATCH', adminRoute + '/' + recordId + '/hide',
        undefined, user.token
    );
    assert.equal(r.status, 403);
    console.log('TEST 6 - Admin permissions: OK');

    // TEST 7 - Administrator can list records
    r = await request(
        'GET', adminRoute, undefined, admin.token
    );
    assert.equal(r.status, 200);
    assert.equal(r.data.length, 1);
    console.log('TEST 7 - Admin record list: OK');

    // TEST 8 - Hide record
    r = await request(
        'PATCH', adminRoute + '/' + recordId + '/hide',
        undefined, admin.token
    );
    assert.equal(r.status, 200);
    assert.equal(r.data.isHidden, true);
    console.log('TEST 8 - Hide record: OK');

    // TEST 9 - Hidden record excluded from wishlist
    r = await request(
        'GET', wishlist, undefined, user.token
    );
    assert.equal(r.status, 200);
    assert.equal(r.data.length, 0);
    console.log('TEST 9 - Hidden favorite excluded: OK');

    // TEST 10 - Hidden record cannot be added
    r = await request(
        'POST', wishlist + '/' + recordId,
        undefined, other.token
    );
    assert.equal(r.status, 404);
    console.log('TEST 10 - Hidden record rejected: OK');

    // TEST 11 - Restore visibility
    r = await request(
        'PATCH', adminRoute + '/' + recordId + '/unhide',
        undefined, admin.token
    );
    assert.equal(r.status, 200);
    assert.equal(r.data.isHidden, false);

    r = await request(
        'GET', wishlist, undefined, user.token
    );
    assert.equal(r.status, 200);
    assert.equal(r.data.length, 1);
    console.log('TEST 11 - Restore record: OK');

    // TEST 12 - Remove favorite
    r = await request(
        'DELETE', wishlist + '/' + recordId,
        undefined, user.token
    );
    assert.equal(r.status, 204);

    r = await request(
        'GET', wishlist, undefined, user.token
    );
    assert.equal(r.status, 200);
    assert.equal(r.data.length, 0);
    console.log('TEST 12 - Remove favorite: OK');

    // TEST 13 - Invalid record identifier
    r = await request(
        'POST', wishlist + '/invalid-id',
        undefined, user.token
    );
    assert.equal(r.status, 400);
    console.log('TEST 13 - Invalid ID rejected: OK');

    // TEST 14 - Soft-deleted records
    r = await request(
        'POST', wishlist + '/' + recordId,
        undefined, user.token
    );
    assert.equal(r.status, 201);

    // Exercise the real owner-only DELETE endpoint, not an artificial deletedAt field.
    assert.match(wishlist, /\/wishlist\/?$/);
    const recordRoute = wishlist.replace(/\/wishlist\/?$/, '/records/') + recordId;
    const Favorite = require('../models/wishlist.model');
    const favoriteFilter = { recordId: inserted.insertedId };
    assert.ok(await Favorite.countDocuments(favoriteFilter) > 0);
    r = await request('DELETE', recordRoute, undefined, user.token);
    assert.equal(r.status, 403);
    assert.ok(await Favorite.countDocuments(favoriteFilter) > 0);
    r = await request('DELETE', recordRoute, undefined, other.token);
    assert.equal(r.status, 204);
    assert.equal(await records.findOne({ _id: inserted.insertedId }), null);
    assert.equal(await Favorite.countDocuments(favoriteFilter), 0);
    r = await request('GET', recordRoute, undefined, user.token);
    assert.equal(r.status, 404);

    r = await request(
        'GET', wishlist, undefined, user.token
    );
    assert.equal(r.status, 200);
    assert.equal(r.data.length, 0);

    r = await request(
        'PATCH', adminRoute + '/' + recordId + '/unhide',
        undefined, admin.token
    );
    assert.equal(r.status, 404);

    console.log('TEST 14 - Physical deletion and favorite cleanup: OK');

    console.log('\nALL 14 WISHLIST AND ADMIN TESTS PASSED');
}

test().catch(error => {
    console.error(error);
    process.exitCode = 1;
}).finally(async () => {
    if (server) {
        await new Promise(resolve => server.close(resolve));
    }

    if (
        mongoose.connection.readyState === 1 &&
        mongoose.connection.name === dbName
    ) {
        await mongoose.connection.dropDatabase();
    }

    await mongoose.disconnect();
});
