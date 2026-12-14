const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { once } = require('node:events');
const express = require('express');
const mongoose = require('mongoose');
const { HttpError, notFound, errorHandler } = require('../middlewares/errors');

let server;
let base;

test.before(async () => {
    // Minimal HTTP app: same production middleware, without MongoDB or test-only production routes.
    const app = express();
    app.use(express.json({ limit: '1kb' }));
    app.post('/body', (req, res) => res.json({ ok: true }));
    app.get('/business/:status', (req, res, next) => {
        next(new HttpError(Number(req.params.status), 'Business error'));
    });
    app.get('/validation', (req, res, next) => {
        next(new mongoose.Error.ValidationError());
    });
    app.get('/cast', (req, res, next) => {
        next(new mongoose.Error.CastError('ObjectId', 'invalid', '_id'));
    });
    app.get('/duplicate', (req, res, next) => {
        const err = new Error('Private index and duplicate value');
        err.code = 11000;
        next(err);
    });
    app.get('/internal', (req, res, next) => {
        next(new Error('Sensitive internal detail'));
    });
    app.use(notFound);
    app.use(errorHandler);
    server = http.createServer(app);
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    base = 'http://127.0.0.1:' + server.address().port;
});

test.after(async () => {
    if (server) await new Promise((resolve, reject) => {
        server.close(err => err ? reject(err) : resolve());
        server.closeAllConnections();
    });
});

async function check(route, status, message, options) {
    const response = await fetch(base + route, options);
    assert.equal(response.status, status, route);
    const body = await response.json();
    assert.deepEqual(Object.keys(body), ['error']);
    assert.equal(typeof body.error, 'string');
    if (message !== undefined) assert.equal(body.error, message);
}

const jsonPost = body => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body });

test('Malformed JSON returns a safe 400 response', async () => {
    await check('/body', 400, 'Invalid JSON body', jsonPost('{'));
});

test('Oversized JSON returns 413', async () => {
    await check('/body', 413, 'Request body too large', jsonPost(JSON.stringify({ value: 'a'.repeat(2048) })));
});

test('Mongoose validation and cast errors return 400', async () => {
    await check('/validation', 400, 'Invalid data');
    await check('/cast', 400, 'Invalid field value');
});

test('MongoDB duplicate key errors return 409 without leaking details', async () => {
    await check('/duplicate', 409, 'Resource already exists');
});

test('Existing business error status and message are preserved', async () => {
    for (const status of [400, 401, 403, 404, 409, 413]) {
        await check('/business/' + status, status, 'Business error');
    }
});

test('Unknown routes preserve the JSON 404 contract', async () => {
    await check('/unknown', 404);
});

test('Internal errors are logged and hidden from HTTP clients', async t => {
    const logger = t.mock.method(console, 'error', () => {});
    await check('/internal', 500, 'Internal server error');
    assert.equal(logger.mock.callCount(), 1);
});

test('Errors after headers were sent are delegated to Express', () => {
    const err = new Error('stream error');
    let forwarded;
    errorHandler(err, {}, { headersSent: true }, value => { forwarded = value; });
    assert.equal(forwarded, err);
});
