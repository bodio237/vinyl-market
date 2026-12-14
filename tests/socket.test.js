const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const jwt = require('jsonwebtoken');
const { io: client } = require('socket.io-client');

const User = require('../models/user.model');
const { initSockets, emitToUser } = require('../sockets');

test('Private socket events are isolated between users',
    { timeout: 15000 }, async (t) => {

    const previousSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = 'local-test-secret-only';

    const userA = '507f1f77bcf86cd799439011';
    const userB = '507f1f77bcf86cd799439012';

    t.mock.method(User, 'findById', (id) => ({
        select: async () => ({
            _id: id,
            username: 'test_user',
            role: 'user'
        })
    }));

    const server = http.createServer();
    const io = initSockets(server);
    const sockets = [];

    t.after(async () => {
        sockets.forEach(socket => socket.disconnect());
        await new Promise(resolve => io.close(resolve));

        if (previousSecret === undefined) {
            delete process.env.JWT_SECRET;
        } else {
            process.env.JWT_SECRET = previousSecret;
        }
    });

    await new Promise(resolve => {
        server.listen(0, '127.0.0.1', resolve);
    });

    const url = `http://127.0.0.1:${server.address().port}`;

    function connect(userId) {
        return new Promise((resolve, reject) => {
            const token = jwt.sign(
                { role: 'user' },
                process.env.JWT_SECRET,
                { subject: userId, expiresIn: '1h' }
            );

            const socket = client(url, {
                autoConnect: false,
                auth: { token },
                transports: ['websocket'],
                reconnection: false,
                timeout: 5000
            });

            sockets.push(socket);

            socket.once('session:ready', () => resolve(socket));
            socket.once('connect_error', reject);
            socket.connect();
        });
    }

    const socketA = await connect(userA);
    const socketB = await connect(userB);

    const receivedA = [];
    const receivedB = [];

    socketA.on('test:private', data => receivedA.push(data));
    socketB.on('test:private', data => receivedB.push(data));

    const barrierA = new Promise(resolve =>
        socketA.once('test:barrier', resolve)
    );

    const barrierB = new Promise(resolve =>
        socketB.once('test:barrier', resolve)
    );

    emitToUser(io, userB, 'test:private', {
        message: 'Private notification'
    });

    io.emit('test:barrier');

    await Promise.all([barrierA, barrierB]);

    assert.equal(receivedA.length, 0);
    assert.equal(receivedB.length, 1);
    assert.equal(
        receivedB[0].message,
        'Private notification'
    );
});
