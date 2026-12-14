const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { once } = require('node:events');
const { randomBytes } = require('node:crypto');
const { setImmediate } = require('node:timers/promises');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

// Dedicated process, database, HTTP port, secret and upload directory.
const suffix = randomBytes(12).toString('hex');
const dbName = 'vm_http_' + suffix;
const password = 'HttpTestVinyl2026!';
process.env.JWT_SECRET = randomBytes(64).toString('hex');
process.env.JWT_EXPIRES_IN = '1h';
const temp = require('node:fs').mkdtempSync(path.join(os.tmpdir(), 'vm-http-'));
process.env.UPLOAD_DIR = temp;
const app = require('../app');
const Record = require('../models/Record');
const User = require('../models/user.model');
const eventBus = require('../events/eventBus');
let server, base, seller, buyer;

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

test('HTTP registration, login and private profile do not expose passwords', async () => {
    for (const account of [seller, buyer]) {
        const { data } = await request('POST', '/api/auth/login', 200, {
            body: { email: account.email, password }
        });
        assert.ok(data.token);
        assert.ok(!Object.hasOwn(data.user, 'passwordHash'));
        assert.ok(!Object.hasOwn(data.user, 'password'));
        const profile = (await request('GET', '/api/auth/me', 200, { token: data.token })).data;
        assert.equal(profile.email, account.email);
        assert.ok(!Object.hasOwn(profile, 'passwordHash'));
        assert.ok(!Object.hasOwn(profile, 'password'));
    }
    await request('POST', '/api/auth/login', 401, {
        body: { email: seller.email, password: 'WrongPassword!' }
    });
});

test('HTTP rejects missing, expired, wrong-secret and deleted-user JWTs', async () => {
    const sub = String(seller.id);
    const claims = { sub, role: 'user' };
    const expired = jwt.sign(claims, process.env.JWT_SECRET, { expiresIn: -1 });
    const wrong = jwt.sign(claims, randomBytes(64).toString('hex'), { expiresIn: '1h' });
    const deleted = await register('deleted');
    await User.deleteOne({ _id: deleted.id });
    for (const token of [undefined, 'not-a-token', expired, wrong, deleted.token]) {
        await request('GET', '/api/auth/me', 401, { token });
    }
    await request('POST', '/api/records', 401, { body: {} });
});

test('HTTP seller-to-buyer sale preserves public sold listing and rejects further offers', async () => {
    const record = await createRecord('Sale');
    const offer = await createOffer(record);
    const sent = (await request('GET', '/api/offers/sent', 200, { token: buyer.token })).data;
    const received = (await request('GET', '/api/offers/received', 200, { token: seller.token })).data;
    assert.ok(sent.some(o => o.offerId === offer.offerId));
    assert.ok(received.some(o => o.offerId === offer.offerId));
    await request('PATCH', `/api/offers/${offer.offerId}/accept`, 200, { token: seller.token });
    const sold = (await request('GET', `/api/records/${record._id}`, 200)).data;
    assert.equal(sold.status, 'sold');
    assert.ok(!Object.hasOwn(sold, 'offers'));
    assert.ok(!Object.hasOwn(sold, 'acceptedOfferId'));
    await request('POST', `/api/records/${record._id}/offers`, 409, { token: buyer.token, body: { amount: 41 } });
    await request('PATCH', `/api/offers/${offer.offerId}/accept`, 409, { token: seller.token });
});

test('HTTP routes enforce ownership and reject own offers and buyer decisions', async () => {
    const record = await createRecord('Rights');
    const url = `/api/records/${record._id}`;
    await request('PATCH', url, 403, { token: buyer.token, body: { price: 12 } });
    await request('DELETE', url, 403, { token: buyer.token });
    await request('POST', url + '/offers', 403, { token: seller.token, body: { amount: 30 } });
    const offer = await createOffer(record);
    await request('PATCH', `/api/offers/${offer.offerId}/accept`, 403, { token: buyer.token });
    await request('PATCH', `/api/offers/${offer.offerId}/reject`, 403, { token: buyer.token });
    await request('PATCH', `/api/offers/${offer.offerId}/reject`, 200, { token: seller.token });
    assert.equal((await request('GET', url, 200)).data.status, 'for_sale');
    await request('DELETE', url, 409, { token: seller.token });
    const fresh = await createRecord('Delete');
    await request('DELETE', `/api/records/${fresh._id}`, 204, { token: seller.token });
    await request('GET', `/api/records/${fresh._id}`, 404);
});

test('HTTP validates filters, pagination, own records and injection-like inputs', async () => {
    const record = await createRecord('Filter');
    const query = new URLSearchParams({ search: record.title, genre: 'Rock', minPrice: '40', maxPrice: '60', page: '1', limit: '1' });
    const result = await request('GET', '/api/records?' + query, 200);
    assert.equal(result.data.length, 1);
    assert.equal(result.data[0]._id, record._id);
    assert.equal(result.headers.get('x-total-count'), '1');
    const mine = (await request('GET', '/api/records/mine', 200, { token: seller.token })).data;
    assert.ok(mine.some(r => r._id === record._id));
    assert.ok(mine.every(r => String(r.seller) === String(seller.id)));
    await request('GET', '/api/records?page=10001', 400);
    await request('GET', '/api/records?minPrice=60&maxPrice=40', 400);
    await request('POST', '/api/auth/login', 400, { body: { email: { $gt: '' }, password } });
    await request('PATCH', `/api/records/${record._id}`, 400, { token: seller.token, body: { price: { $gt: 1 } } });
    await request('POST', `/api/records/${record._id}/offers`, 400, { token: buyer.token, body: { amount: '40' } });
});

test('HTTP multipart upload and retrieval work with owner authorization', async () => {
    const record = await createRecord('Cover');
    const url = `/api/records/${record._id}`;
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAALElEQVR4nO3NMQEAMAjAsDFx3GhCOSbgSwU0Udnvsn96BwAAAAAAAAAAAIsN0ZABWCPvov4AAAAASUVORK5CYII=', 'base64');
    function form(buffer = png) {
        const data = new FormData();
        data.append('cover', new Blob([buffer], { type: 'image/png' }), 'cover.png');
        return data;
    }
    await request('POST', url + '/cover', 403, { token: buyer.token, form: form() });
    await request('POST', url + '/cover', 200, { token: seller.token, form: form() });
    const listing = (await request('GET', url, 200)).data;
    assert.match(listing.coverImage, /^\/uploads\//);
    const image = await request('GET', listing.coverImage, 200);
    assert.deepEqual(image.data, png);
    await request('POST', url + '/cover', 413, { token: seller.token, form: form(Buffer.alloc(5 * 1024 * 1024 + 1)) });
    await request('DELETE', url, 204, { token: seller.token });
    await request('GET', listing.coverImage, 404);
});

test('HTTP concurrent decisions produce exactly one sale', async () => {
    const record = await createRecord('Concurrent');
    const other = await register('other');
    const first = await createOffer(record);
    const second = await createOffer(record, other.token, 42);
    const ids = [first.offerId, second.offerId];
    const responses = await Promise.all(Array.from({ length: 20 }, async (_, i) => {
        const response = await fetch(base + `/api/offers/${ids[i % 2]}/accept`, {
            method: 'PATCH', headers: { Authorization: 'Bearer ' + seller.token }, signal: AbortSignal.timeout(15000)
        });
        await response.arrayBuffer();
        return response.status;
    }));
    assert.equal(responses.filter(s => s === 200).length, 1);
    assert.equal(responses.filter(s => s === 409).length, 19);
    const stored = await Record.findById(record._id);
    assert.equal(stored.status, 'sold');
    assert.equal(stored.offers.filter(o => o.status === 'accepted').length, 1);
    assert.equal(stored.offers.filter(o => o.status === 'rejected').length, 1);
});

test('HTTP offer creation survives failed listeners and emits the V1 contract', async t => {
    const record = await createRecord('Events');
    const captured = [];
    const log = t.mock.method(console, 'error', () => {});
    const unsubscribe = [
        eventBus.subscribe('offer.created', () => { throw new Error('test sync failure'); }),
        eventBus.subscribe('offer.created', async () => { throw new Error('test async failure'); }),
        eventBus.subscribe('offer.created', payload => captured.push(payload))
    ];
    try {
        const offer = await createOffer(record);
        await setImmediate();
        assert.equal(captured.length, 1);
        const payload = captured[0];
        assert.equal(payload.version, 1);
        assert.equal(payload.type, 'offer.created');
        assert.equal(payload.recordTitle, record.title);
        assert.equal(payload.recordId, record._id);
        assert.equal(payload.offerId, offer.offerId);
        assert.equal(payload.sellerId, String(seller.id));
        assert.equal(payload.buyerId, String(buyer.id));
        assert.equal(payload.amount, 40);
        assert.equal(new Date(payload.occurredAt).toISOString(), payload.occurredAt);
        assert.equal(log.mock.callCount(), 2);
        await request('POST', `/api/records/${record._id}/offers`, 409, { token: buyer.token, body: { amount: 41 } });
        assert.equal(captured.length, 1);
        await request('GET', '/health', 200);
    } finally { unsubscribe.forEach(fn => fn()); }
});
