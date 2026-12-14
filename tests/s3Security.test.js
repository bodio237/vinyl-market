const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { once } = require('node:events');
const { randomBytes } = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const mongoose = require('mongoose');

// Dedicated process, database, HTTP port, secret and upload directory.
const suffix = randomBytes(12).toString('hex');
const dbName = 'vm_s3_' + suffix;
const password = 'HttpTestVinyl2026!';
process.env.JWT_SECRET = randomBytes(64).toString('hex');
process.env.JWT_EXPIRES_IN = '1h';
const temp = require('node:fs').mkdtempSync(path.join(os.tmpdir(), 'vm-s3-'));
process.env.UPLOAD_DIR = temp;
const app = require('../app');
const Record = require('../models/Record');
const User = require('../models/user.model');
let server, base, seller, buyer, third;

async function request(method, route, status, { token, body, form } = {}) {
    const headers = {};
    if (token) headers.Authorization = 'Bearer ' + token;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(base + route, {
        method, headers,
        body: form || (body === undefined ? undefined : JSON.stringify(body)),
        signal: AbortSignal.timeout(15000)
    });
    const data = response.headers.get('content-type')?.includes('application/json')
        ? await response.json() : Buffer.from(await response.arrayBuffer());
    assert.equal(response.status, status, `${method} ${route}`);
    if (status >= 400) assert.equal(typeof data.error, 'string');
    return { data, headers: response.headers };
}

async function register(label) {
    const email = `${label}_${suffix}@example.com`;
    const { data } = await request('POST', '/api/auth/register', 201, {
        body: { username: `${label}_${suffix.slice(0, 12)}`, email, password }
    });
    assert.ok(data.token);
    assert.ok(data.user._id);
    assert.equal(data.user.role, 'user');
    assert.equal(data.user.email, email);
    assert.ok(!Object.hasOwn(data.user, 'passwordHash'));
    assert.ok(!Object.hasOwn(data.user, 'password'));
    return { id: data.user._id, email, token: data.token };
}

async function createRecord(label, token = seller.token) {
    const { data } = await request('POST', '/api/records', 201, {
        token, body: { title: `${label} ${suffix}`, artist: 'Test Artist',
            genre: 'Rock', condition: 'NM', price: 50, year: 1977 }
    });
    assert.ok(data._id);
    return data;
}

async function createOffer(record, token = buyer.token, amount = 40) {
    const { data } = await request('POST', `/api/records/${record._id}/offers`, 201,
        { token, body: { amount } });
    assert.ok(data.offerId);
    return data;
}

test.before(async () => {
    await mongoose.connect(process.env.TEST_MONGO_URL || 'mongodb://127.0.0.1:27017', {
        dbName, serverSelectionTimeoutMS: 5000
    });
    await Promise.all([User.init(), Record.init()]);
    server = http.createServer(app);
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    base = 'http://127.0.0.1:' + server.address().port;
    seller = await register('seller');
    buyer = await register('buyer');
    third = await register('third');
});

test.after(async () => {
    try {
        if (server) await new Promise((resolve, reject) => {
            server.close(err => err ? reject(err) : resolve());
            server.closeAllConnections();
        });
    } finally {
        try {
            if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
        } finally {
            try { await mongoose.disconnect(); }
            finally { await fs.rm(temp, { recursive: true, force: true }); }
        }
    }
});


// Session 3, slides 12-15: explicit negative cases and side effects.
test('S3 rejects password operator injection', async () => {
    await request('POST', '/api/auth/login', 400, {
        body: { email: seller.email, password: { $ne: null } }
    });
});

test('S3 rejects seller mass assignment at creation', async () => {
    const title = 'Forbidden seller ' + suffix;
    await request('POST', '/api/records', 400, {
        token: seller.token, body: { title, artist: 'Test Artist', genre: 'Rock', condition: 'NM', price: 50, seller: buyer.id }
    });
    assert.equal(await Record.exists({ title }), null);
});

test('S3 rejects seller reassignment at update', async () => {
    const record = await createRecord('Owner protection');
    await request('PATCH', `/api/records/${record._id}`, 400, { token: seller.token, body: { seller: buyer.id } });
    const stored = await Record.findById(record._id);
    assert.equal(String(stored.seller), String(seller.id));
});

test('S3 rejects direct status changes', async () => {
    const record = await createRecord('Status protection');
    await request('PATCH', `/api/records/${record._id}`, 400, { token: seller.token, body: { status: 'sold' } });
    assert.equal((await Record.findById(record._id)).status, 'for_sale');
});

test('S3 registration cannot grant administrator privileges', async () => {
    const email = `role_${suffix}@example.com`;
    const response = await fetch(base + '/api/auth/register', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: `role_${suffix.slice(0,12)}`, email, password, role: 'admin' }),
        signal: AbortSignal.timeout(15000)
    });
    const data = await response.json();
    assert.ok([400, 201].includes(response.status), `unexpected status ${response.status}`);
    const stored = await User.findOne({ email });
    if (response.status === 400) assert.equal(stored, null);
    else {
        assert.equal(data.user.role, 'user');
        assert.equal(stored.role, 'user');
        await request('GET', '/api/admin/records', 403, { token: data.token });
    }
});

test('S3 offers are private and public records expose no private offers or email', async () => {
    const record = await createRecord('Private offers');
    const offer = await createOffer(record);
    const sent = (await request('GET', '/api/offers/sent', 200, { token: buyer.token })).data;
    const received = (await request('GET', '/api/offers/received', 200, { token: seller.token })).data;
    assert.ok(sent.some(o => o.offerId === offer.offerId));
    assert.ok(received.some(o => o.offerId === offer.offerId));
    for (const route of ['/api/offers/sent', '/api/offers/received']) {
        const foreign = (await request('GET', route, 200, { token: third.token })).data;
        assert.deepEqual(foreign, []);
    }
    const publicRecord = (await request('GET', `/api/records/${record._id}`, 200)).data;
    assert.ok(!Object.hasOwn(publicRecord, 'offers'));
    assert.ok(!Object.hasOwn(publicRecord, 'acceptedOfferId'));
    for (const payload of [publicRecord, sent, received]) {
        const text = JSON.stringify(payload);
        assert.ok(!text.includes(seller.email) && !text.includes(buyer.email));
        assert.ok(!text.includes('passwordHash'));
    }
});

test('S3 invalid ObjectId returns 400, not 500', async () => {
    await request('GET', '/api/records/not-an-id', 400);
    await request('PATCH', '/api/records/not-an-id', 400, { token: seller.token, body: { price: 10 } });
    await request('POST', '/api/wishlist/not-an-id', 400, { token: buyer.token });
});

test('S3 a sold record cannot be edited or deleted by its seller', async () => {
    const record = await createRecord('Sold protection');
    const offer = await createOffer(record);
    await request('PATCH', `/api/offers/${offer.offerId}/accept`, 200, { token: seller.token });
    await request('PATCH', `/api/records/${record._id}`, 409, { token: seller.token, body: { price: 12 } });
    await request('DELETE', `/api/records/${record._id}`, 409, { token: seller.token });
    const stored = await Record.findById(record._id);
    assert.equal(stored.status, 'sold');
    assert.equal(stored.price, 50);
});

test('S3 all private REST routes reject anonymous access', async () => {
    const record = await createRecord('Private routes');
    const offer = await createOffer(record);
    const id = record._id;
    const routes = [
        ['GET','/api/auth/me'], ['PATCH','/api/auth/me'],
        ['GET','/api/records/mine'], ['POST','/api/records'],
        ['PATCH',`/api/records/${id}`], ['DELETE',`/api/records/${id}`],
        ['POST',`/api/records/${id}/cover`], ['POST',`/api/records/${id}/offers`],
        ['GET','/api/offers/sent'], ['GET','/api/offers/received'],
        ['PATCH',`/api/offers/${offer.offerId}/accept`], ['PATCH',`/api/offers/${offer.offerId}/reject`],
        ['GET','/api/notifications'], ['PATCH','/api/notifications/read-all'],
        ['PATCH',`/api/notifications/${id}/read`], ['GET','/api/wishlist'],
        ['POST',`/api/wishlist/${id}`], ['DELETE',`/api/wishlist/${id}`],
        ['GET','/api/admin/records'], ['PATCH',`/api/admin/records/${id}/hide`], ['PATCH',`/api/admin/records/${id}/unhide`]
    ];
    for (const [method, route] of routes) await request(method, route, 401);
    // These two public session endpoints authenticate using the refresh token itself.
    for (const route of ['/api/auth/refresh','/api/auth/logout']) {
        await request('POST', route, 401, { body: {} });
    }
});
