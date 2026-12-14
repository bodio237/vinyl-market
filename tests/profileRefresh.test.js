'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const http = require('node:http');
const mongoose = require('mongoose');

// An isolated database and a dedicated JWT secret, never the demo database.
const dbName = 'vinylmarket_test_profile_' + crypto.randomBytes(8).toString('hex');
const uri = process.env.TEST_MONGO_URL || 'mongodb://127.0.0.1:27017';
process.env.JWT_SECRET = crypto.randomBytes(64).toString('hex');
process.env.JWT_EXPIRES_IN = '1h';
const app = require('../app');
const User = require('../models/user.model');
const RefreshToken = require('../models/refreshToken.model');
const password = 'ProfileTest2026!';
let server, base, profile, other, tokenUser;
const hash = token => crypto.createHash('sha256').update(token).digest('hex');

async function request(method, path, body, token) {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await fetch(base + path, {
        method, headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(10000)
    });
    const raw = await response.text();
    let data;
    try { data = raw ? JSON.parse(raw) : null; }
    catch { data = raw; }
    return { status: response.status, data };
}
function expect(result, status, label) {
    assert.equal(result.status, status, label);
    return result.data;
}
function checkPrivate(user) {
    assert.ok(user && user._id);
    for (const field of ['password', 'passwordHash', 'tokenHash', 'refreshToken']) {
        assert.equal(Object.hasOwn(user, field), false, `Private field exposed: ${field}`);
    }
}
async function register(username) {
    const data = expect(await request('POST', '/api/auth/register', {
        username, email: `${username}@example.test`, password
    }), 201, 'register');
    checkPrivate(data.user);
    assert.equal(typeof data.token, 'string');
    assert.match(data.refreshToken, /^[a-f0-9]{64}$/);
    return data;
}
async function login(email) {
    const data = expect(await request('POST', '/api/auth/login', { email, password }), 200, 'login');
    assert.equal(typeof data.token, 'string');
    assert.match(data.refreshToken, /^[a-f0-9]{64}$/);
    return data;
}
function refresh(refreshToken) { return request('POST', '/api/auth/refresh', { refreshToken }); }

before(async () => {
    await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 10000 });
    assert.equal(mongoose.connection.name, dbName);
    await Promise.all([User.init(), RefreshToken.init()]);
    server = http.createServer(app);
    await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(0, '127.0.0.1', resolve);
    });
    base = `http://127.0.0.1:${server.address().port}`;
    profile = await register('profile_original');
    other = await register('profile_other');
    tokenUser = await register('profile_tokens');
});

after(async () => {
    try {
        if (server?.listening) await new Promise((resolve, reject) => server.close(err => err ? reject(err) : resolve()));
    } finally {
        try {
            if (mongoose.connection.readyState === 1 && mongoose.connection.name === dbName && /^vinylmarket_test_profile_[a-f0-9]{16}$/.test(dbName)) {
                await mongoose.connection.dropDatabase();
            }
        } finally { await mongoose.disconnect(); }
    }
});

test('Profile can be read and updated, persists in MongoDB and supports login with the new email', async () => {
    const before = expect(await request('GET', '/api/auth/me', undefined, profile.token), 200, 'read profile');
    assert.equal(before._id, profile.user._id);
    checkPrivate(before);
    const updated = expect(await request('PATCH', '/api/auth/me', {
        username: '  profile_updated  ', email: '  PROFILE_UPDATED@example.test  '
    }, profile.token), 200, 'update profile');
    assert.equal(updated._id, profile.user._id);
    assert.equal(updated.username, 'profile_updated');
    assert.equal(updated.email, 'profile_updated@example.test');
    checkPrivate(updated);
    const stored = await User.findById(profile.user._id).lean();
    assert.equal(stored.username, updated.username);
    assert.equal(stored.email, updated.email);
    const again = expect(await request('GET', '/api/auth/me', undefined, profile.token), 200, 'read updated profile');
    assert.equal(again.email, updated.email);
    assert.equal((await login(updated.email)).user._id, profile.user._id);
    expect(await request('POST', '/api/auth/login', { email: profile.user.email, password }), 401, 'old email');
});

test('Profile requires authentication and rejects forbidden fields and invalid updates', async () => {
    expect(await request('PATCH', '/api/auth/me', { username: 'blocked' }), 401, 'missing JWT');
    for (const data of [{ role: 'admin' }, { passwordHash: 'fake' }, { _id: other.user._id }, { email: 'invalid' }, { username: '   ' }, {}]) {
        expect(await request('PATCH', '/api/auth/me', data, profile.token), 400, 'invalid profile update');
    }
    const stored = await User.findById(profile.user._id).lean();
    assert.equal(stored.role, 'user');
    assert.equal(stored.username, 'profile_updated');
    assert.equal((await User.findById(other.user._id).lean()).username, other.user.username);
});

test('Duplicate profile emails and usernames return 409 and leave the profile unchanged', async () => {
    for (const data of [{ email: other.user.email }, { username: other.user.username }]) {
        expect(await request('PATCH', '/api/auth/me', data, profile.token), 409, 'duplicate profile field');
    }
    const stored = await User.findById(profile.user._id).lean();
    assert.equal(stored.email, 'profile_updated@example.test');
    assert.equal(stored.username, 'profile_updated');
});

test('Refresh tokens are hashed in MongoDB and rotation revokes the old token', async () => {
    const session = await login(tokenUser.user.email);
    const old = session.refreshToken;
    const initial = await RefreshToken.findOne({ tokenHash: hash(old) }).lean();
    assert.ok(initial);
    assert.equal(String(initial.userId), tokenUser.user._id);
    assert.equal(initial.revokedAt, null);
    assert.ok(initial.expiresAt > new Date());
    assert.equal(JSON.stringify(initial).includes(old), false);
    const next = expect(await refresh(old), 200, 'refresh');
    assert.equal(next.user._id, tokenUser.user._id);
    checkPrivate(next.user);
    assert.match(next.refreshToken, /^[a-f0-9]{64}$/);
    assert.notEqual(next.refreshToken, old);
    assert.ok((await RefreshToken.findOne({ tokenHash: hash(old) }).lean()).revokedAt);
    const replacement = await RefreshToken.findOne({ tokenHash: hash(next.refreshToken) }).lean();
    assert.ok(replacement);
    assert.equal(replacement.revokedAt, null);
    expect(await refresh(old), 401, 'old refresh token replay');
    const me = expect(await request('GET', '/api/auth/me', undefined, next.token), 200, 'new access token');
    assert.equal(me._id, tokenUser.user._id);
});

test('Concurrent refresh attempts allow exactly one rotation', async () => {
    const session = await login(tokenUser.user.email);
    const results = await Promise.all([refresh(session.refreshToken), refresh(session.refreshToken)]);
    assert.deepEqual(results.map(r => r.status).sort((a,b) => a-b), [200,401]);
    const success = results.find(r => r.status === 200).data;
    assert.notEqual(success.refreshToken, session.refreshToken);
    assert.ok((await RefreshToken.findOne({ tokenHash: hash(success.refreshToken) }).lean()));
});

test('Logout revokes the refresh token and prevents reuse', async () => {
    const session = await login(tokenUser.user.email);
    expect(await request('POST', '/api/auth/logout', { refreshToken: session.refreshToken }), 204, 'logout');
    assert.ok((await RefreshToken.findOne({ tokenHash: hash(session.refreshToken) }).lean()).revokedAt);
    expect(await refresh(session.refreshToken), 401, 'logged-out token');
});

test('Refresh rejects missing, malformed, unknown and expired tokens', async () => {
    expect(await request('POST', '/api/auth/refresh', {}), 401, 'missing refresh token');
    expect(await refresh('invalid'), 401, 'malformed refresh token');
    expect(await refresh(crypto.randomBytes(32).toString('hex')), 401, 'unknown refresh token');
    const session = await login(tokenUser.user.email);
    const result = await RefreshToken.updateOne({ tokenHash: hash(session.refreshToken) }, { $set: { expiresAt: new Date(Date.now() - 60000) } });
    assert.equal(result.matchedCount, 1);
    expect(await refresh(session.refreshToken), 401, 'expired refresh token');
});

test('Refresh rejects a token belonging to a deleted user', async () => {
    const deleted = await register('profile_deleted');
    const result = await User.deleteOne({ _id: deleted.user._id });
    assert.equal(result.deletedCount, 1);
    expect(await refresh(deleted.refreshToken), 401, 'deleted user refresh token');
});
