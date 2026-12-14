const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');
const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const app = require('../app');
const User = require('../models/user.model');
const RefreshToken = require('../models/refreshToken.model');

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
        signal: AbortSignal.timeout(15000)
    });

    return {
        status: response.status,
        data: response.status === 204
            ? null
            : await response.json()
    };
}

async function test() {
    const uri = process.env.TEST_MONGO_URL || process.env.MONGO_URL || 'mongodb://127.0.0.1:27017';
    await mongoose.connect(uri, { dbName });

    server = http.createServer(app);

    await new Promise(resolve =>
        server.listen(0, '127.0.0.1', resolve)
    );

    base = 'http://127.0.0.1:' +
        server.address().port + '/api/auth';

    const account = {
        username: 'security_' + id,
        email: id + '@example.com',
        password: 'VinylTest2026!'
    };

    let r = await request('POST', '/register', {
        ...account,
        role: 'admin'
    });

    assert.equal(r.status, 201);
    assert.equal(r.data.user.role, 'user');
    assert.ok(r.data.token);
    assert.ok(r.data.refreshToken);

    const session = r.data;

    console.log('TEST 1 - Registration and role protection: OK');

    const stored = await User.findById(
        session.user._id
    ).select('+passwordHash');

    assert.notEqual(stored.passwordHash, account.password);
    assert.ok(await bcrypt.compare(
        account.password, stored.passwordHash
    ));

    assert.equal(session.user.passwordHash, undefined);

    console.log('TEST 2 - Password hashing: OK');

    const storedRefresh = await RefreshToken.findOne({
        userId: session.user._id
    }).select('+tokenHash');

    const expectedHash = crypto.createHash('sha256')
        .update(session.refreshToken)
        .digest('hex');

    assert.equal(storedRefresh.tokenHash, expectedHash);

    console.log('TEST 3 - Refresh token hashing: OK');

    r = await request('POST', '/register', account);
    assert.equal(r.status, 409);

    console.log('TEST 4 - Duplicate account rejected: OK');

    r = await request('POST', '/login', {
        email: account.email,
        password: 'WrongPassword'
    });
    assert.equal(r.status, 401);

    console.log('TEST 5 - Wrong password rejected: OK');

    r = await request('POST', '/login', {
        email: account.email,
        password: account.password
    });
    assert.equal(r.status, 200);
    assert.ok(r.data.token);
    assert.ok(r.data.refreshToken);

    console.log('TEST 6 - Login: OK');

    r = await request('GET', '/me');
    assert.equal(r.status, 401);

    console.log('TEST 7 - Missing token rejected: OK');

    const forgedToken = jwt.sign(
        { role: 'admin' },
        'incorrect-secret',
        { subject: session.user._id, expiresIn: '1h' }
    );

    r = await request('GET', '/me', undefined, forgedToken);
    assert.equal(r.status, 401);

    console.log('TEST 8 - Forged JWT rejected: OK');

    const expiredToken = jwt.sign(
        { role: 'user' },
        process.env.JWT_SECRET,
        { subject: session.user._id, expiresIn: -1 }
    );

    r = await request('GET', '/me', undefined, expiredToken);
    assert.equal(r.status, 401);

    console.log('TEST 9 - Expired JWT rejected: OK');

    r = await request(
        'GET', '/me', undefined, session.token
    );
    assert.equal(r.status, 200);
    assert.equal(r.data.passwordHash, undefined);

    r = await request(
        'PATCH', '/me',
        { username: 'updated_' + id },
        session.token
    );
    assert.equal(r.status, 200);
    assert.equal(r.data.username, 'updated_' + id);

    console.log('TEST 10 - Profile management: OK');

    r = await request(
        'PATCH', '/me',
        { role: 'admin' },
        session.token
    );
    assert.equal(r.status, 400);

    console.log('TEST 11 - Privilege escalation rejected: OK');

    const refreshBody = {
        refreshToken: session.refreshToken
    };

    const results = await Promise.all([
        request('POST', '/refresh', refreshBody),
        request('POST', '/refresh', refreshBody)
    ]);

    assert.deepEqual(
        results.map(x => x.status).sort(),
        [200, 401]
    );

    const renewed = results.find(x => x.status === 200).data;

    assert.ok(renewed.token);
    assert.ok(renewed.refreshToken);
    assert.notEqual(
        renewed.refreshToken, session.refreshToken
    );

    console.log('TEST 12 - Concurrent refresh protection: OK');

    r = await request('POST', '/logout', {
        refreshToken: renewed.refreshToken
    });
    assert.equal(r.status, 204);

    r = await request('POST', '/refresh', {
        refreshToken: renewed.refreshToken
    });
    assert.equal(r.status, 401);

    console.log('TEST 13 - Logout and revocation: OK');

    console.log('\nALL 13 AUTH SECURITY TESTS PASSED');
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
