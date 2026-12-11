const test = require('node:test');
const assert = require('node:assert/strict');

const {
    authenticate,
    authorize
} = require('../middlewares/auth.middleware');

test('Reject requests without a token', async () => {
    await authenticate({ headers: {} }, {}, (error) => {
        assert.equal(error.status, 401);
    });
});

test('Reject unauthorized user', () => {
    authorize('admin')(
        { user: { role: 'user' } },
        {},
        (error) => {
            assert.equal(error.status, 403);
        }
    );
});

test('Allow administrator', () => {
    let allowed = false;

    authorize('admin')(
        { user: { role: 'admin' } },
        {},
        (error) => {
            assert.equal(error, undefined);
            allowed = true;
        }
    );

    assert.equal(allowed, true);
});

test('Reject unauthenticated user', () => {
    authorize('admin')({}, {}, (error) => {
        assert.equal(error.status, 401);
    });
});
