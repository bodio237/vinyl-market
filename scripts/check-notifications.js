const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');
const crypto = require('node:crypto');
const { io: client } = require('socket.io-client');

const app = require('../app');
const { initSockets } = require('../sockets');
const eventBus = require('../events/eventBus');

const {
    registerNotificationListeners
} = require('../services/notification.service');

const id = crypto.randomBytes(6).toString('hex');
const dbName = 'vinylmarket_test_' + id;

let io;
let socket;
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

function waitEvent(socket, event) {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
            socket.off(event, handler);
            reject(new Error('Timeout: ' + event));
        }, 8000);

        function handler(data) {
            clearTimeout(timer);
            resolve(data);
        }

        socket.once(event, handler);
    });
}

async function test() {
    await mongoose.connect(process.env.TEST_MONGO_URL || process.env.MONGO_URL, {
        dbName
    });

    const server = http.createServer(app);

    io = initSockets(server);
    registerNotificationListeners(io);

    await new Promise(resolve =>
        server.listen(0, '127.0.0.1', resolve)
    );

    base = 'http://127.0.0.1:' + server.address().port;

    const seller = await register('seller');
    const buyer = await register('buyer');

    socket = client(base, {
        autoConnect: false,
        auth: { token: seller.token },
        transports: ['websocket'],
        reconnection: false
    });

    const ready = waitEvent(socket, 'session:ready');

    socket.connect();
    await ready;

    const eventData = {
        sellerId: seller.user._id,
        buyerId: buyer.user._id,
        recordId: new mongoose.Types.ObjectId().toString(),
        offerId: new mongoose.Types.ObjectId().toString()
    };

    // TEST 1 - Real-time notification
    const received = waitEvent(socket, 'notification:new');

    eventBus.emit('offer.created', eventData);

    const notification = await received;

    assert.equal(notification.type, 'offer.created');
    assert.equal(notification.userId, seller.user._id);

    console.log('TEST 1 - Real-time notification: OK');

    // TEST 2 - Notification persistence
    const list = await request(
        'GET', '/api/notifications',
        undefined, seller.token
    );

    assert.equal(list.status, 200);
    assert.equal(list.data.length, 1);
    assert.equal(list.data[0]._id, notification._id);
    assert.equal(list.data[0].isRead, false);

    console.log('TEST 2 - MongoDB persistence: OK');

    // TEST 3 - Private notification list
    const buyerList = await request(
        'GET', '/api/notifications',
        undefined, buyer.token
    );

    assert.equal(buyerList.status, 200);
    assert.equal(buyerList.data.length, 0);

    console.log('TEST 3 - Notification privacy: OK');

    // TEST 4 - Forbidden modification
    const forbidden = await request(
        'PATCH',
        '/api/notifications/' + notification._id + '/read',
        undefined, buyer.token
    );

    assert.equal(forbidden.status, 404);

    console.log('TEST 4 - Cross-user modification rejected: OK');

    // TEST 5 - Mark notification as read
    const read = await request(
        'PATCH',
        '/api/notifications/' + notification._id + '/read',
        undefined, seller.token
    );

    assert.equal(read.status, 200);
    assert.equal(read.data.isRead, true);

    console.log('TEST 5 - Mark as read: OK');

    // TEST 6 - Offline notifications
    eventBus.emit('offer.accepted', eventData);

    eventBus.emit('offer.rejected', {
        ...eventData,
        offerId: new mongoose.Types.ObjectId().toString()
    });

    let offline;

    for (let i = 0; i < 50; i++) {
        offline = await request(
            'GET', '/api/notifications',
            undefined, buyer.token
        );

        assert.equal(offline.status, 200);

        if (offline.data.length === 2) break;

        await new Promise(r => setTimeout(r, 100));
    }

    assert.equal(offline.data.length, 2);

    assert.deepEqual(
        offline.data.map(n => n.type).sort(),
        ['offer.accepted', 'offer.rejected']
    );

    console.log('TEST 6 - Offline notifications: OK');

    // TEST 7 - Mark all as read
    const allRead = await request(
        'PATCH', '/api/notifications/read-all',
        undefined, buyer.token
    );

    assert.equal(allRead.status, 200);
    assert.equal(allRead.data.modifiedCount, 2);

    console.log('TEST 7 - Mark all as read: OK');

    // TEST 8 - Unauthorized access
    const unauthorized = await request(
        'GET', '/api/notifications'
    );

    assert.equal(unauthorized.status, 401);

    console.log('TEST 8 - Unauthorized access: OK');

    console.log('\nALL 8 NOTIFICATION TESTS PASSED');
}

test().catch(error => {
    console.error(error);
    process.exitCode = 1;
}).finally(async () => {
    if (socket) socket.disconnect();

    if (io) {
        await new Promise(resolve => io.close(resolve));
    }

    if (
        mongoose.connection.readyState === 1 &&
        mongoose.connection.name === dbName
    ) {
        await mongoose.connection.dropDatabase();
    }

    await mongoose.disconnect();
});
