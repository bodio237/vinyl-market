const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { once } = require('node:events');
const { spawnSync } = require('node:child_process');
const { validateJwtSecret } = require('../middlewares/security');
const app = require('../app');
let server;
let base;

test.before(async () => {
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

test('Security headers are sent without exposing Express', async () => {
    const response = await fetch(base + '/health');
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('x-powered-by'), null);
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    assert.ok(response.headers.get('content-security-policy'));
    await response.text();
});

test('Swagger HTML and script remain accessible', async () => {
    for (const route of ['/api-docs/', '/api-docs/swagger-ui-init.js', '/api-docs.json']) {
        const response = await fetch(base + route);
        assert.equal(response.status, 200, route);
        await response.text();
    }
});

test('Authentication requests share an IP-based rate limit', async () => {
    // Deliberately malformed JSON: no user or database is required.
    for (let i = 0; i < 21; i++) {
        const route = i % 2 ? '/api/auth/register' : '/api/auth/login';
        const response = await fetch(base + route, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: '{'
        });
        assert.equal(response.status, i < 20 ? 400 : 429);
        if (i === 20) {
            assert.ok(response.headers.get('retry-after'));
            assert.match((await response.json()).error, /Too many/);
        } else {
            await response.text();
        }
    }
    const health = await fetch(base + '/health');
    assert.equal(health.status, 200);
    await health.text();
});

test('Invalid JWT configuration is rejected before connecting to MongoDB', () => {
    for (const secret of ['', 'short', ' '.repeat(64)]) {
        assert.throws(() => validateJwtSecret(secret), /JWT_SECRET/);
    }
    assert.doesNotThrow(() => validateJwtSecret('a'.repeat(64)));
    const result = spawnSync(process.execPath, ['server.js'], {
        cwd: require('node:path').resolve(__dirname, '..'),
        env: { ...process.env, JWT_SECRET: '', MONGO_URL: 'mongodb://127.0.0.1:1/test' },
        encoding: 'utf8', timeout: 5000
    });
    assert.ifError(result.error);
    assert.notEqual(result.status, 0);
    assert.match(result.stdout + result.stderr, /JWT_SECRET must contain at least 32 bytes/);
});
