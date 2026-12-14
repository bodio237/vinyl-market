const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../app');

test('Security headers and login rate limiting',
    { timeout: 15000 }, async (t) => {

    const server = http.createServer(app);

    await new Promise(resolve =>
        server.listen(0, '127.0.0.1', resolve)
    );

    t.after(() => new Promise(resolve =>
        server.close(resolve)
    ));

    const base = 'http://127.0.0.1:' +
        server.address().port;

    const health = await fetch(base + '/health');

    assert.equal(health.status, 200);
    assert.equal(
        health.headers.get('x-content-type-options'),
        'nosniff'
    );
    assert.equal(
        health.headers.get('x-powered-by'),
        null
    );

    await health.text();

    for (let i = 0; i < 11; i++) {
        const response = await fetch(
            base + '/api/auth/login',
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({})
            }
        );

        assert.equal(response.status, i < 10 ? 400 : 429);
        await response.text();
    }
});
