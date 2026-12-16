const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const crypto = require('node:crypto');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { io: connectSocket } = require('socket.io-client');

process.env.JWT_SECRET = crypto.randomBytes(64).toString('hex');

const app = require('../app');
const User = require('../models/user.model');
const { initSockets } = require('../sockets');

test('Secure password change and session revocation',
    { timeout: 60000 }, async (t) => {

    const dbName = 'vinylmarket_password_test_' +
        crypto.randomBytes(8).toString('hex');

    const server = http.createServer(app);
    let io;
    const clients = [];

    t.after(async () => {
        clients.forEach(client => client.disconnect());

        if (io) {
            server.closeAllConnections();
            await new Promise(resolve => io.close(resolve));
        }

        try {
            if (mongoose.connection.name === dbName) {
                await mongoose.connection.dropDatabase();
            }
        } finally {
            await mongoose.disconnect();
        }
    });

    await mongoose.connect('mongodb://127.0.0.1:27017', {
        dbName
    });

    io = initSockets(server);
    app.set('io', io);

    await new Promise(resolve =>
        server.listen(0, '127.0.0.1', resolve)
    );

    const base = `http://127.0.0.1:${server.address().port}`;
    const oldPassword = 'OldTestPassword2026!';
    const newPassword = 'NewTestPassword2026!';

    async function request(method, path, body, token) {
        const headers = {
            'Content-Type': 'application/json'
        };

        if (token) {
            headers.Authorization = `Bearer ${token}`;
        }

        const response = await fetch(base + path, {
            method,
            headers,
            body: body === undefined
                ? undefined
                : JSON.stringify(body)
        });

        const text = await response.text();

        return {
            status: response.status,
            data: text ? JSON.parse(text) : null
        };
    }

    const credentials = {
        username: 'password_test',
        email: 'password_test@example.com',
        password: oldPassword
    };

    const registration = await request(
        'POST', '/api/auth/register', credentials
    );

    assert.equal(registration.status, 201);

    const { user, token, refreshToken } = registration.data;
    const path = '/api/auth/password';

    const body = {
        currentPassword: oldPassword,
        newPassword
    };

    assert.equal(
        (await request('PATCH', path, body)).status, 401
    );
    console.log('TEST 1 - Authentication required: OK');

    assert.equal(
        (await request('PATCH', path, {
            ...body, currentPassword: 'WrongPassword!'
        }, token)).status, 403
    );
    console.log('TEST 2 - Wrong current password: OK');

    assert.equal(
        (await request('PATCH', path, {
            ...body, newPassword: '123'
        }, token)).status, 400
    );
    console.log('TEST 3 - Short password rejected: OK');

    assert.equal(
        (await request('PATCH', path, {
            ...body, newPassword: oldPassword
        }, token)).status, 400
    );
    console.log('TEST 4 - Identical password rejected: OK');

    assert.equal(
        (await request('PATCH', path, {
            ...body, role: 'admin'
        }, token)).status, 400
    );
    console.log('TEST 5 - Forbidden fields rejected: OK');

    const client = connectSocket(base, {
        auth: { token },
        reconnection: false,
        autoConnect: false
    });

    clients.push(client);

    await new Promise((resolve, reject) => {
        client.once('session:ready', resolve);
        client.once('connect_error', reject);
        client.connect();
    });

    const disconnected = new Promise(resolve =>
        client.once('disconnect', resolve)
    );

    assert.equal(
        (await request('PATCH', path, body, token)).status,
        204
    );
    console.log('TEST 6 - Password changed: OK');

    const stored = await User.findById(user._id)
        .select('+passwordHash');

    assert.notEqual(stored.passwordHash, newPassword);
    assert.equal(
        await bcrypt.compare(newPassword, stored.passwordHash),
        true
    );
    assert.equal(stored.sessionVersion, 1);
    console.log('TEST 7 - Hash and session version: OK');

    assert.equal(
        (await request('POST', '/api/auth/login', {
            email: credentials.email,
            password: oldPassword
        })).status, 401
    );
    console.log('TEST 8 - Old password rejected: OK');

    assert.equal(
        (await request('GET', '/api/auth/me',
            undefined, token)).status, 401
    );
    console.log('TEST 9 - Old access token rejected: OK');

    assert.equal(
        (await request('POST', '/api/auth/refresh', {
            refreshToken
        })).status, 401
    );
    console.log('TEST 10 - Old refresh token rejected: OK');

    await disconnected;
    assert.equal(client.connected, false);
    console.log('TEST 11 - WebSocket disconnected: OK');

    const oldClient = connectSocket(base, {
        auth: { token },
        reconnection: false,
        autoConnect: false
    });

    clients.push(oldClient);

    await new Promise((resolve, reject) => {
        oldClient.once('connect_error', resolve);
        oldClient.once('connect', () =>
            reject(new Error('Revoked socket accepted'))
        );
        oldClient.connect();
    });

    console.log('TEST 12 - Old WebSocket token rejected: OK');

    const login = await request('POST', '/api/auth/login', {
        email: credentials.email,
        password: newPassword
    });

    assert.equal(login.status, 200);
    assert.ok(login.data.token);
    assert.ok(login.data.refreshToken);

    assert.equal(
        (await request('GET', '/api/auth/me',
            undefined, login.data.token)).status, 200
    );

    console.log('TEST 13 - New password and session: OK');
    console.log('\nALL 13 PASSWORD CHECKS PASSED');
});
