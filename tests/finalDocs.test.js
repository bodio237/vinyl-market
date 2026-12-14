const test = require('node:test');
const assert = require('node:assert/strict');
const spec = require('../docs/openapi');
test('OpenAPI describes all integrated backend routes and session rotation',()=>{
    const required={ '/api/auth/me':['get','patch'], '/api/auth/refresh':['post'], '/api/auth/logout':['post'], '/api/notifications':['get'], '/api/notifications/read-all':['patch'], '/api/notifications/{id}/read':['patch'], '/api/wishlist':['get'], '/api/wishlist/{recordId}':['post','delete'], '/api/admin/records':['get'], '/api/admin/records/{id}/hide':['patch'], '/api/admin/records/{id}/unhide':['patch'] };
    for(const [url,methods] of Object.entries(required)) for(const method of methods) assert.ok(spec.paths[url]?.[method],method+' '+url);
    assert.deepEqual(spec.paths['/api/auth/refresh'].post.security,[]);
    assert.ok(spec.paths['/api/auth/refresh'].post.responses[429]);
    assert.ok(spec.paths['/api/admin/records'].get.responses[403]);
    assert.ok(spec.components.schemas.FinalSession.required.includes('refreshToken'));
});
test('Malformed refresh attempts are rate limited before any database access', async()=>{
    const http = require('node:http');
    const app = require('../app');
    const server = http.createServer(app);
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    try {
        const url='http://127.0.0.1:'+server.address().port+'/api/auth/refresh';
        for(let i=0;i<21;i++) {
            const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({refreshToken:'invalid'})});
            await response.text();
            assert.equal(response.status,i===20?429:401);
        }
    } finally { await new Promise(resolve=>server.close(resolve)); }
});
