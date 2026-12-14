const test = require('node:test');
const assert = require('node:assert/strict');
const spec = require('../docs/openapi');
const p = spec.paths;
test('OpenAPI describes current record and offer money limits', () => {
    const s = spec.components.schemas;
    assert.equal(s.VmRecordInput.properties.price.maximum, 10000);
    assert.equal(s.VmOfferInput.properties.amount.multipleOf, 0.01);
    assert.ok(p['/api/records/{id}/offers'].post.responses[409]);
    assert.ok(p['/api/records/{id}/offers'].post.description.includes('50'));
});
test('OpenAPI documents pagination, rate limits and public response schemas', () => {
    const response = p['/api/records'].get.responses[200];
    for (const name of ['X-Total-Count','X-Page','X-Limit','X-Total-Pages']) assert.ok(response.headers[name]);
    assert.equal(response.content['application/json'].schema.type, 'array');
    assert.ok(p['/api/auth/login'].post.responses[429]);
    assert.ok(p['/api/auth/register'].post.responses[429]);
    assert.ok(!Object.hasOwn(spec.components.schemas.VmUser.properties,'passwordHash'));
    assert.equal(Object.keys(p).length, 24);
    assert.equal(p['/api/records/{id}'].delete.responses[204].content,undefined);
});
