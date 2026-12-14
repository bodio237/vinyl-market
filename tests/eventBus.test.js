const test = require('node:test');
const assert = require('node:assert/strict');
const { setImmediate } = require('node:timers/promises');
const eventBus = require('../events/eventBus');

test('Synchronous listener errors are isolated', t => {
    const type = 'test.sync';
    const calls = [];

    t.after(() => eventBus.removeAllListeners(type));

    const logger = t.mock.method(console, 'error', () => {});

    eventBus.on(type, () => {
        throw new Error('Synchronous failure');
    });

    eventBus.on(type, payload => {
        calls.push(payload);
    });

    eventBus.publish(type, { amount: 40 });

    assert.deepEqual(calls, [{ amount: 40 }]);
    assert.equal(logger.mock.callCount(), 1);
});

test('Asynchronous listener errors are handled', async t => {
    const type = 'test.async';
    const calls = [];

    t.after(() => eventBus.removeAllListeners(type));

    const logger = t.mock.method(console, 'error', () => {});

    eventBus.on(type, async () => {
        throw new Error('Asynchronous failure');
    });

    eventBus.on(type, payload => {
        calls.push(payload);
    });

    eventBus.publish(type, { amount: 25 });

    await setImmediate();

    assert.deepEqual(calls, [{ amount: 25 }]);
    assert.equal(logger.mock.callCount(), 1);
});

test('Listeners can subscribe and unsubscribe', t => {
    const type = 'test.subscription';
    let count = 0;

    t.after(() => eventBus.removeAllListeners(type));

    const unsubscribe = eventBus.subscribe(type, () => {
        count++;
    });

    eventBus.publish(type, {});
    unsubscribe();
    eventBus.publish(type, {});

    assert.equal(count, 1);
});
