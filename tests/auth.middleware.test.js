const test = require('node:test');
const assert = require('node:assert/strict');
const { authenticate, authorize } = require('../middlewares/auth.middleware');

test('Reject requests without a token', async () => {
    const calls = [];
    await authenticate({ headers: {} }, {}, error => calls.push(error));
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.status, 401);
});

test('Reject unauthorized user', async () => {
    const calls = [];
    await authorize('admin')({ user: { role: 'user' } }, {}, error => calls.push(error));
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.status, 403);
});

test('Allow administrator', async () => {
    const calls = [];
    await authorize('admin')({ user: { role: 'admin' } }, {}, error => calls.push(error));
    assert.equal(calls.length, 1);
    assert.equal(calls[0], undefined);
});

test('Reject unauthenticated user', async () => {
    const calls = [];
    await authorize('admin')({}, {}, error => calls.push(error));
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.status, 401);
});
