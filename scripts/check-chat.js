const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { randomBytes } = require('node:crypto');

const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { io: connectSocket } = require('socket.io-client');

process.env.JWT_SECRET = randomBytes(48).toString('hex');
process.env.JWT_EXPIRES_IN = '1h';

const app = require('../app');
const User = require('../models/user.model');
const Record = require('../models/Record');
const Chat = require('../models/Chat');
const Message = require('../models/Message');
const { initSockets } = require('../sockets');

function tokenFor(user, expiresIn = '1h') {
    return jwt.sign({
        sub: String(user._id),
        role: user.role,
        sessionVersion: user.sessionVersion ?? 0
    }, process.env.JWT_SECRET, {
        algorithm: 'HS256',
        expiresIn
    });
}

function waitEvent(socket, event, timeout = 4000) {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
            socket.off(event, handler);
            reject(new Error(`Timeout: ${event}`));
        }, timeout);

        function handler(value) {
            clearTimeout(timer);
            socket.off(event, handler);
            resolve(value);
        }

        socket.on(event, handler);
    });
}

test('Private chat integration', {
    timeout: 90000
}, async t => {
    const dbName = 'vinylmarket_chat_test_' +
        randomBytes(8).toString('hex');

    const clients = [];
    let io;

    t.after(async () => {
        clients.forEach(socket => socket.disconnect());

        if (io) {
            await new Promise(resolve => io.close(resolve));
        }

        if (mongoose.connection.readyState === 1 &&
            mongoose.connection.name === dbName) {
            await mongoose.connection.dropDatabase();
        }

        await mongoose.disconnect();
    });

    await mongoose.connect(
        process.env.CHAT_TEST_MONGO_URL ||
        'mongodb://127.0.0.1:27017',
        { dbName }
    );

    await Promise.all([
        User.init(),
        Record.init(),
        Chat.init(),
        Message.init()
    ]);

    const passwordHash = await bcrypt.hash(
        'InitialPassword123!', 10
    );

    const buyer = await User.create({
        username: 'chat_buyer',
        email: 'chat_buyer@example.com',
        passwordHash
    });

    const seller = await User.create({
        username: 'chat_seller',
        email: 'chat_seller@example.com',
        passwordHash
    });

    const outsider = await User.create({
        username: 'chat_outsider',
        email: 'chat_outsider@example.com',
        passwordHash,
        role: 'admin'
    });

    const record = await Record.create({
        title: 'Private chat record',
        artist: 'Test artist',
        genre: 'Rock',
        condition: 'NM',
        price: 25,
        seller: seller._id
    });

    const buyerToken = tokenFor(buyer);
    const sellerToken = tokenFor(seller);
    const outsiderToken = tokenFor(outsider);

    const server = http.createServer(app);
    io = initSockets(server);
    app.set('io', io);

    await new Promise(resolve => {
        server.listen(0, '127.0.0.1', resolve);
    });

    const base = `http://127.0.0.1:${server.address().port}`;

    async function request(method, path, token, body) {
        const headers = {};

        if (token) {
            headers.Authorization = `Bearer ${token}`;
        }

        if (body !== undefined) {
            headers['Content-Type'] = 'application/json';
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

    async function openSocket(token) {
        const socket = connectSocket(base, {
            auth: { token },
            autoConnect: false,
            reconnection: false,
            forceNew: true
        });

        clients.push(socket);

        const connected = waitEvent(socket, 'connect');
        socket.connect();
        await connected;

        return socket;
    }

    let result;

    await t.test('Anonymous and expired JWT refused', async () => {
        result = await request('GET', '/api/chats');

        assert.equal(result.status, 401);

        result = await request(
            'GET', '/api/chats', tokenFor(buyer, -1)
        );

        assert.equal(result.status, 401);

        const socket = connectSocket(base, {
            autoConnect: false,
            reconnection: false,
            forceNew: true
        });

        clients.push(socket);

        const rejected = waitEvent(socket, 'connect_error');

        socket.connect();
        await rejected;
    });

    await t.test('Invalid identifiers and self-chat refused', async () => {
        result = await request(
            'POST',
            '/api/chats',
            buyerToken,
            { recordId: 'invalid' }
        );

        assert.equal(result.status, 400);

        result = await request(
            'POST',
            '/api/chats',
            sellerToken,
            { recordId: String(record._id) }
        );

        assert.equal(result.status, 409);

        result = await request(
            'POST',
            '/api/chats',
            buyerToken,
            {
                recordId: String(record._id),
                seller: String(outsider._id)
            }
        );

        assert.equal(result.status, 400);
    });

    let chat;

    await t.test('Concurrent idempotent chat creation', async () => {
        const responses = await Promise.all(
            Array.from({ length: 4 }, () =>
                request(
                    'POST',
                    '/api/chats',
                    buyerToken,
                    { recordId: String(record._id) }
                )
            )
        );

        assert.equal(
            responses.filter(r => r.status === 201).length,
            1
        );

        assert.ok(
            responses.every(r => [200, 201].includes(r.status))
        );

        chat = responses[0].data;

        assert.ok(chat._id);

        assert.ok(
            responses.every(r => r.data._id === chat._id)
        );

        assert.equal(await Chat.countDocuments(), 1);
        assert.equal(chat.canSend, true);
        assert.equal(chat.buyer._id, String(buyer._id));
        assert.equal(chat.seller._id, String(seller._id));

        assert.deepEqual(
            Object.keys(chat.buyer).sort(),
            ['_id', 'username']
        );

        assert.equal(chat.lastMessage, null);
    });

    const path = `/api/chats/${chat._id}`;

    await t.test('Participant access and outsider exclusion', async () => {
        for (const token of [buyerToken, sellerToken]) {
            result = await request('GET', '/api/chats', token);

            assert.equal(result.status, 200);
            assert.equal(result.data.length, 1);

            result = await request('GET', path, token);

            assert.equal(result.status, 200);
        }

        result = await request(
            'GET', '/api/chats', outsiderToken
        );

        assert.deepEqual(result.data, []);

        for (const endpoint of [path, path + '/messages']) {
            result = await request(
                'GET', endpoint, outsiderToken
            );

            assert.equal(result.status, 404);
        }

        result = await request(
            'POST',
            path + '/messages',
            outsiderToken,
            { text: 'Forbidden' }
        );

        assert.equal(result.status, 404);
    });

    const buyerSocket = await openSocket(buyerToken);
    const sellerSocket = await openSocket(sellerToken);
    const outsiderSocket = await openSocket(outsiderToken);

    await t.test('Private Socket.IO rooms', async () => {
        const buyerAck = await buyerSocket.timeout(4000)
            .emitWithAck('join_room', chat._id);

        const sellerAck = await sellerSocket.timeout(4000)
            .emitWithAck('join_room', chat._id);

        const outsiderAck = await outsiderSocket.timeout(4000)
            .emitWithAck('join_room', chat._id);

        assert.equal(buyerAck.ok, true);
        assert.equal(sellerAck.ok, true);
        assert.equal(outsiderAck.ok, false);
    });

    await t.test('Message validation and identity protection', async () => {
        const invalidBodies = [
            { text: '' },
            { text: '   ' },
            { text: 'a'.repeat(2001) },
            { text: 123 },
            {
                text: 'Impersonation',
                from: String(seller._id)
            }
        ];

        for (const body of invalidBodies) {
            result = await request(
                'POST',
                path + '/messages',
                buyerToken,
                body
            );

            assert.equal(result.status, 400);
        }

        assert.equal(await Message.countDocuments(), 0);
    });

    let firstMessage;

    await t.test('Persistence and private realtime delivery', async () => {
        let leaked = false;

        outsiderSocket.on('new_message', () => {
            leaked = true;
        });

        const receivedByBuyer = waitEvent(
            buyerSocket, 'new_message'
        );

        const receivedBySeller = waitEvent(
            sellerSocket, 'new_message'
        );

        const [response, buyerEvent, sellerEvent] =
            await Promise.all([
                request(
                    'POST',
                    path + '/messages',
                    buyerToken,
                    { text: '  Bonjour, disponible ?  ' }
                ),
                receivedByBuyer,
                receivedBySeller
            ]);

        assert.equal(response.status, 201);

        firstMessage = response.data;

        assert.equal(
            firstMessage.text,
            'Bonjour, disponible ?'
        );

        assert.equal(firstMessage.from, String(buyer._id));
        assert.equal(firstMessage.chat, chat._id);

        assert.equal(buyerEvent._id, firstMessage._id);
        assert.equal(sellerEvent._id, firstMessage._id);

        assert.equal(await Message.countDocuments(), 1);

        await new Promise(resolve => setTimeout(resolve, 150));

        assert.equal(leaked, false);
    });

    await t.test('History and reconnection', async () => {
        sellerSocket.disconnect();

        result = await request(
            'POST',
            path + '/messages',
            sellerToken,
            { text: 'Oui, il est disponible.' }
        );

        assert.equal(result.status, 201);

        const reconnected = await openSocket(sellerToken);

        const ack = await reconnected.timeout(4000)
            .emitWithAck('join_room', chat._id);

        assert.equal(ack.ok, true);

        result = await request(
            'GET', path + '/messages', sellerToken
        );

        assert.equal(result.status, 200);
        assert.equal(result.data.length, 2);

        assert.equal(
            new Set(result.data.map(m => m._id)).size,
            2
        );

        assert.equal(
            result.data[0]._id,
            firstMessage._id
        );
    });

    await t.test('Hidden, sold and deleted records', async () => {
        await Record.updateOne(
            { _id: record._id },
            { isHidden: true }
        );

        result = await request('GET', path, buyerToken);

        assert.equal(result.data.canSend, false);

        result = await request(
            'POST',
            path + '/messages',
            buyerToken,
            { text: 'Hidden record' }
        );

        assert.equal(result.status, 409);

        await Record.updateOne(
            { _id: record._id },
            { isHidden: false, status: 'sold' }
        );

        result = await request('GET', path, buyerToken);

        assert.equal(result.data.canSend, true);

        result = await request(
            'POST',
            path + '/messages',
            buyerToken,
            { text: 'Merci pour la vente.' }
        );

        assert.equal(result.status, 201);

        result = await request(
            'POST',
            '/api/chats',
            outsiderToken,
            { recordId: String(record._id) }
        );

        assert.equal(result.status, 409);

        await Record.deleteOne({ _id: record._id });

        result = await request('GET', path, buyerToken);

        assert.equal(result.status, 200);
        assert.equal(result.data.canSend, false);
        assert.equal(
            result.data.record.title,
            'Private chat record'
        );

        result = await request(
            'GET', path + '/messages', buyerToken
        );

        assert.equal(result.data.length, 3);

        result = await request(
            'POST',
            path + '/messages',
            buyerToken,
            { text: 'Deleted record' }
        );

        assert.equal(result.status, 409);
    });

    await t.test('Password change and session revocation', async () => {
        const disconnected = waitEvent(
            buyerSocket, 'disconnect'
        );

        [result] = await Promise.all([
            request(
                'PATCH',
                '/api/auth/password',
                buyerToken,
                {
                    currentPassword: 'InitialPassword123!',
                    newPassword: 'ChangedPassword456!'
                }
            ),
            disconnected
        ]);

        assert.ok([200, 204].includes(result.status));

        result = await request('GET', path, buyerToken);

        assert.equal(result.status, 401);

        const rejectedSocket = connectSocket(base, {
            auth: { token: buyerToken },
            reconnection: false,
            autoConnect: false,
            forceNew: true
        });

        clients.push(rejectedSocket);

        const rejected = waitEvent(
            rejectedSocket, 'connect_error'
        );

        rejectedSocket.connect();
        await rejected;

        result = await request(
            'POST',
            '/api/auth/login',
            null,
            {
                email: buyer.email,
                password: 'ChangedPassword456!'
            }
        );

        assert.equal(result.status, 200);
        assert.ok(result.data.token);

        result = await request(
            'GET', path, result.data.token
        );

        assert.equal(result.status, 200);
    });

    await t.test('Existing API and Swagger remain available', async () => {
        result = await request('GET', '/health');

        assert.equal(result.status, 200);
        assert.equal(result.data.status, 'ok');

        result = await request('GET', '/api-docs.json');

        assert.equal(result.status, 200);
        assert.ok(result.data.paths['/api/chats']);
        assert.ok(
            result.data.paths['/api/chats/{id}/messages']
        );
    });
});
