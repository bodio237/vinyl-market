const str = { type: 'string' };
const num = { type: 'number' };
const int = { type: 'integer' };

const recordInput = {
    type: 'object',
    properties: {
        title: str,
        artist: str,
        genre: str,
        year: int,
        condition: {
            type: 'string',
            enum: ['M', 'NM', 'VG+', 'VG', 'G']
        },
        price: { type: 'number', example: 35 },
        description: str
    }
};

const jsonBody = schema => ({
    required: true,
    content: {
        'application/json': { schema }
    }
});

const object = (properties, required = []) => ({
    type: 'object',
    properties,
    required
});

const param = (name, schema = str, location = 'query') => ({
    name,
    in: location,
    required: location === 'path',
    schema
});

const operation = (tag, summary, code, auth = false, extra = {}) => ({
    tags: [tag],
    summary,
    security: auth ? [{ bearerAuth: [] }] : [],
    responses: {
        [code]: { description: 'Success' },
        400: { description: 'Invalid request' },
        ...(auth ? {
            401: { description: 'Authentication required' },
            403: { description: 'Access forbidden' }
        } : {}),
        404: { description: 'Resource not found' },
        409: { description: 'Conflict' },
        500: { description: 'Internal server error' }
    },
    ...extra
});

module.exports = {
    openapi: '3.0.3',
    info: {
        title: 'VinylMarket API',
        version: '1.0.0',
        description: 'REST API for a vinyl marketplace. ISEN Node.js project by Pricilia Bodio and Danielle Keune.'
    },
    servers: [{ url: '/' }],
    tags: [
        { name: 'System' },
        { name: 'Authentication' },
        { name: 'Records' },
        { name: 'Offers' },
        { name: 'Media' }
    ],
    components: {
        securitySchemes: {
            bearerAuth: {
                type: 'http',
                scheme: 'bearer',
                bearerFormat: 'JWT'
            }
        },
        schemas: {
            RecordInput: recordInput
        }
    },
    paths: {}
};

Object.assign(module.exports.paths, {
    '/health': {
        get: operation('System', 'Check API health', 200)
    },
    '/api/auth/register': {
        post: operation('Authentication', 'Create an account', 201, false, {
            requestBody: jsonBody(object({
                username: { type: 'string', example: 'vinylfan' },
                email: { type: 'string', format: 'email' },
                password: { type: 'string', format: 'password', minLength: 8 }
            }, ['username', 'email', 'password']))
        })
    },
    '/api/auth/login': {
        post: operation('Authentication', 'Login and obtain JWT', 200, false, {
            requestBody: jsonBody(object({
                email: { type: 'string', format: 'email' },
                password: { type: 'string', format: 'password' }
            }, ['email', 'password']))
        })
    },
    '/api/auth/me': {
        get: operation('Authentication', 'Get my profile', 200, true)
    },
    '/api/records': {
        get: operation('Records', 'List and filter records', 200, false, {
            parameters: [
                param('search'),
                param('fullText'),
                param('genre'),
                param('year', int),
                param('condition', recordInput.properties.condition),
                param('status', {
                    type: 'string',
                    enum: ['for_sale', 'sold']
                }),
                param('minPrice', num),
                param('maxPrice', num),
                param('page', { type: 'integer', minimum: 1, default: 1 }),
                param('limit', { type: 'integer', minimum: 1, maximum: 100, default: 20 }),
                param('sort', {
                    type: 'string',
                    enum: ['newest', 'oldest', 'price_asc', 'price_desc', 'title_asc']
                })
            ],
            description: 'Filters can be combined. Do not combine search and fullText.'
        }),
        post: operation('Records', 'Create a record listing', 201, true, {
            requestBody: jsonBody({
                ...recordInput,
                required: ['title', 'artist', 'genre', 'condition', 'price']
            })
        })
    },
    '/api/records/mine': {
        get: operation('Records', 'List my records', 200, true)
    },
    '/api/records/{id}': {
        parameters: [param('id', str, 'path')],
        get: operation('Records', 'Get record details', 200),
        patch: operation('Records', 'Update my record', 200, true, {
            requestBody: jsonBody(recordInput)
        }),
        delete: operation('Records', 'Delete my record', 204, true)
    }
});

Object.assign(module.exports.paths, {
    '/api/records/{id}/offers': {
        parameters: [param('id', str, 'path')],
        post: operation('Offers', 'Make an offer', 201, true, {
            requestBody: jsonBody(object({
                amount: {
                    type: 'number',
                    minimum: 0.01,
                    example: 25
                }
            }, ['amount']))
        })
    },
    '/api/offers/sent': {
        get: operation('Offers', 'List my sent offers', 200, true)
    },
    '/api/offers/received': {
        get: operation('Offers', 'List my received offers', 200, true)
    },
    '/api/offers/{id}/accept': {
        parameters: [param('id', str, 'path')],
        patch: operation('Offers', 'Accept an offer and sell record', 200, true)
    },
    '/api/offers/{id}/reject': {
        parameters: [param('id', str, 'path')],
        patch: operation('Offers', 'Reject an offer', 200, true)
    },
    '/api/records/{id}/cover': {
        parameters: [param('id', str, 'path')],
        post: operation('Media', 'Upload a record cover', 200, true, {
            description: 'JPEG, PNG or WebP. Maximum size: 5 MiB.',
            requestBody: {
                required: true,
                content: {
                    'multipart/form-data': {
                        schema: object({
                            cover: {
                                type: 'string',
                                format: 'binary'
                            }
                        }, ['cover'])
                    }
                }
            }
        })
    },
    '/uploads/{filename}': {
        parameters: [param('filename', str, 'path')],
        get: operation('Media', 'Retrieve a record cover', 200)
    }
});

module.exports.paths['/api/auth/login'].post.responses[401] = {
    description: 'Invalid credentials'
};

// Documentation enrichment - phase 11.12
;(function enrich(spec) {
    const p = spec.paths;
    const methods = {
        '/health': ['get'], '/api/auth/register': ['post'], '/api/auth/login': ['post'], '/api/auth/me': ['get'],
        '/api/records': ['get','post'], '/api/records/mine': ['get'], '/api/records/{id}': ['get','patch','delete'],
        '/api/records/{id}/offers': ['post'], '/api/offers/sent': ['get'], '/api/offers/received': ['get'],
        '/api/offers/{id}/accept': ['patch'], '/api/offers/{id}/reject': ['patch'], '/api/records/{id}/cover': ['post'], '/uploads/{filename}': ['get']
    };
    for (const [url, verbs] of Object.entries(methods)) for (const verb of verbs) {
        if (!p?.[url]?.[verb]?.responses) throw new Error('Missing OpenAPI operation: '+verb+' '+url);
    }
    const str = {type:'string'};
    const id = {type:'string',pattern:'^[a-fA-F0-9]{24}$',example:'000000000000000000000101'};
    const money = {type:'number',minimum:0.01,maximum:10000,multipleOf:0.01,example:40.5};
    const date = {type:'string',format:'date-time'};
    const condition = {type:'string',enum:['M','NM','VG+','VG','G']};
    const ref = name => ({$ref:'#/components/schemas/'+name});
    const arr = name => ({type:'array',items:ref(name)});
    const json = schema => ({'application/json':{schema}});
    spec.components ||= {};
    spec.components.schemas ||= {};
    Object.assign(spec.components.schemas, {
        VmError: {type:'object',required:['error'],properties:{error:str},example:{error:'Authentication required'}},
        VmUser: {type:'object',required:['_id','username','email','role'],properties:{_id:id,username:str,email:{type:'string',format:'email'},role:{type:'string',enum:['user','admin']}}},
        VmSession: {type:'object',required:['user','token'],properties:{user:ref('VmUser'),token:{type:'string',description:'JWT access token'}}},
        VmRecordInput: {type:'object',required:['title','artist','genre','condition','price'],additionalProperties:false,properties:{title:str,artist:str,genre:str,condition,price:money,year:{type:'integer',minimum:1900},description:str},example:{title:'Rumours',artist:'Fleetwood Mac',genre:'Rock',condition:'NM',price:35,year:1977}},
        VmRecordPatch: {type:'object',minProperties:1,additionalProperties:false,properties:{title:str,artist:str,genre:str,condition,price:money,year:{type:'integer',minimum:1900},description:str},example:{price:32.5}},
        VmRecord: {type:'object',properties:{_id:id,title:str,artist:str,genre:str,condition,price:money,year:{type:'integer'},description:str,coverImage:{type:'string',nullable:true,example:'/uploads/example.png'},seller:id,status:{type:'string',enum:['for_sale','sold']},createdAt:date,updatedAt:date}},
        VmOffer: {type:'object',properties:{offerId:id,recordId:id,recordTitle:str,buyerId:id,sellerId:id,amount:money,status:{type:'string',enum:['pending','accepted','rejected']},createdAt:date,updatedAt:date}},
        VmOfferInput: {type:'object',required:['amount'],additionalProperties:false,properties:{amount:money},example:{amount:40}}
    });
    const op = (url,verb) => p[url][verb];
    const response = (url,verb,code,schema,description) => {
        const r = op(url,verb).responses;
        r[code] = {...r[code],description,content:json(schema)};
    };
    const body = (url,verb,name) => {
        const o=op(url,verb);
        o.requestBody={...o.requestBody,required:true,content:json(ref(name))};
    };
    const descriptions={400:'Invalid request or validation error',401:'Missing or invalid authentication',403:'Forbidden operation',404:'Resource not found',409:'Conflict with current resource state',413:'Request body or upload too large',415:'Unsupported image format',429:'Too many authentication requests',500:'Internal server error'};
    for (const [url, verbs] of Object.entries(methods)) for (const verb of verbs) {
        const o=op(url,verb);
        for (const [code,r] of Object.entries(o.responses)) if (+code>=400 && !r.$ref) {
            r.content=json(ref('VmError'));
        }
        if (url !== '/uploads/{filename}') for (const code of [500]) o.responses[code] ||= {description:descriptions[code],content:json(ref('VmError'))};
    }
    function errors(url,verb,codes) {
        const r=op(url,verb).responses;
        for (const code of codes) r[code]={...r[code],description:descriptions[code],content:json(ref('VmError'))};
    }
    response('/health','get',200,{type:'object',properties:{status:{type:'string',example:'ok'}}},'Server is available');
    response('/api/auth/register','post',201,ref('VmSession'),'Account created');
    response('/api/auth/login','post',200,ref('VmSession'),'Authenticated');
    response('/api/auth/me','get',200,ref('VmUser'),'Current user');
    errors('/api/auth/register','post',[400,409,413,429]); errors('/api/auth/login','post',[400,401,413,429]);
    errors('/api/auth/me','get',[401]);
    response('/api/records','get',200,arr('VmRecord'),'Public catalogue page');
    response('/api/records/mine','get',200,arr('VmRecord'),'Current user records');
    response('/api/records','post',201,ref('VmRecord'),'Record created');
    response('/api/records/{id}','get',200,ref('VmRecord'),'Public record');
    response('/api/records/{id}','patch',200,ref('VmRecord'),'Record updated');
    body('/api/records','post','VmRecordInput'); body('/api/records/{id}','patch','VmRecordPatch');
    const del=op('/api/records/{id}','delete');
    del.description='Owner only. Physical deletion is allowed only for a for_sale record with no offers. Its cover is cleaned up after deletion.';
    del.responses[204]={description:'Record deleted; no response body'};
    errors('/api/records/{id}','delete',[400,401,403,404,409]);
    errors('/api/records/{id}','patch',[400,401,403,404,409,413]);
    errors('/api/records','post',[400,401,413]);
    errors('/api/records','get',[400]);
    const listing=op('/api/records','get');
    listing.responses[200].headers ||= {};
    for (const [name,description] of Object.entries({'X-Total-Count':'Total matching records','X-Page':'Current page','X-Limit':'Page size','X-Total-Pages':'Total pages'})) listing.responses[200].headers[name]={description,schema:{type:'integer',minimum:0}};
    for (const param of listing.parameters || []) {
        if (param.in==='query' && ['minPrice','maxPrice'].includes(param.name)) param.schema={...param.schema,type:'number',minimum:0,maximum:10000,multipleOf:0.01};
        if (param.in==='query' && param.name==='page') param.schema={...param.schema,type:'integer',minimum:1,maximum:10000,default:1};
        if (param.in==='query' && param.name==='limit') param.schema={...param.schema,type:'integer',minimum:1,maximum:100,default:20};
    }
    response('/api/records/{id}/offers','post',201,ref('VmOffer'),'Offer created');
    body('/api/records/{id}/offers','post','VmOfferInput');
    op('/api/records/{id}/offers','post').description='Authenticated buyer; one pending offer per buyer and record, maximum 50 offers total per record. A new offer after rejection is allowed below the cap.';
    errors('/api/records/{id}/offers','post',[400,401,403,404,409,413]);
    for (const url of ['/api/offers/sent','/api/offers/received']) response(url,'get',200,arr('VmOffer'),'Offers visible to the authenticated user');
    for (const action of ['accept','reject']) {
        const url='/api/offers/{id}/'+action;
        response(url,'patch',200,ref('VmOffer'),'Offer '+(action==='accept'?'accepted':'rejected'));
        errors(url,'patch',[400,401,403,404,409]);
    }
    const cover=op('/api/records/{id}/cover','post');
    cover.description='Owner only; multipart field cover; JPEG, PNG or WebP up to 5 MiB. Signature and MIME checks, not full image decoding.';
    errors('/api/records/{id}/cover','post',[400,401,403,404,409,413,415]);
    return spec;
})(module.exports);

// BEGIN FINAL BACKEND OPENAPI
(() => {
    const spec = module.exports;
    const paths = spec.paths;
    const json = schema => ({'application/json': {schema}});
    const ref = name => ({$ref: '#/components/schemas/' + name});
    const reply = (description, schema) => ({description, ...(schema ? {content:json(schema)} : {})});
    const errors = codes => Object.fromEntries(codes.map(code => [code,reply(({400:'Invalid request',401:'Authentication required or invalid token',403:'Forbidden',404:'Resource not found',409:'Conflict',429:'Too many authentication attempts',500:'Internal server error'})[code],{type:'object',properties:{error:{type:'string'}}})]));
    const body = schema => ({required:true,content:json(schema)});
    const operation = (tag,summary,code,description,opts={}) => ({tags:[tag],summary,security:opts.public?[]:[{bearerAuth:[]}],...(opts.body?{requestBody:body(opts.body)}:{}),...(opts.parameters?{parameters:opts.parameters}:{}),responses:{[code]:reply(description,opts.response),...errors(opts.errors||[401,500])}});
    const id = name => ({name,in:'path',required:true,schema:{type:'string',pattern:'^[a-fA-F0-9]{24}$'}});
    spec.components ||= {}; spec.components.schemas ||= {};
    Object.assign(spec.components.schemas,{
        FinalPublicUser:{type:'object',properties:{_id:{type:'string'},username:{type:'string'},email:{type:'string',format:'email'},role:{type:'string',enum:['user','admin']}}},
        FinalSession:{type:'object',required:['user','token','refreshToken'],properties:{user:ref('FinalPublicUser'),token:{type:'string',description:'JWT access token'},refreshToken:{type:'string',pattern:'^[a-f0-9]{64}$',description:'Opaque refresh token; rotate on use'}}},
        FinalRefreshInput:{type:'object',required:['refreshToken'],properties:{refreshToken:{type:'string',pattern:'^[a-f0-9]{64}$'}}},
        FinalProfileInput:{type:'object',minProperties:1,additionalProperties:false,properties:{username:{type:'string'},email:{type:'string',format:'email'}}}
    });
    for (const [url,code] of [['/api/auth/register','201'],['/api/auth/login','200']]) {
        const op=paths[url].post;
        op.responses[code]=reply('Authenticated session',ref('FinalSession'));
    }
    paths['/api/auth/me'].patch=operation('Authentication','Update own profile','200','Updated public user',{body:ref('FinalProfileInput'),response:ref('FinalPublicUser'),errors:[400,401,404,409,500]});
    spec.components.schemas.FinalPasswordInput = {
        type: 'object',
        required: ['currentPassword', 'newPassword'],
        additionalProperties: false,
        properties: {
            currentPassword: {
                type: 'string',
                format: 'password'
            },
            newPassword: {
                type: 'string',
                format: 'password',
                minLength: 8,
                description: 'Maximum 72 UTF-8 bytes'
            }
        }
    };

    paths['/api/auth/password'] = {
        patch: operation(
            'Authentication',
            'Change own password',
            '204',
            'Password changed; previous sessions revoked',
            {
                body: ref('FinalPasswordInput'),
                errors: [400,401,403,404,409,413,429,500]
            }
        )
    };

    paths['/api/auth/refresh']={post:operation('Authentication','Rotate refresh token','200','New authenticated session',{public:true,body:ref('FinalRefreshInput'),response:ref('FinalSession'),errors:[401,429,500]})};
    paths['/api/auth/logout']={post:operation('Authentication','Revoke refresh token','204','Refresh token revoked',{public:true,body:ref('FinalRefreshInput'),errors:[401,500]})};
    paths['/api/notifications']={get:operation('Notifications','List own notifications','200','Own notifications')};
    paths['/api/notifications/read-all']={patch:operation('Notifications','Mark all own notifications as read','200','Notifications updated')};
    paths['/api/notifications/{id}/read']={patch:operation('Notifications','Mark own notification as read','200','Notification updated',{parameters:[id('id')],errors:[400,401,404,500]})};
    paths['/api/wishlist']={get:operation('Wishlist','List own favorite records','200','Own favorites; hidden and deleted records excluded')};
    paths['/api/wishlist/{recordId}']={
        post:operation('Wishlist','Add record to favorites','201','Favorite created',{parameters:[id('recordId')],errors:[400,401,404,409,500]}),
        delete:operation('Wishlist','Remove favorite','204','Favorite removed',{parameters:[id('recordId')],errors:[400,401,404,500]})
    };
    paths['/api/admin/records']={get:operation('Administration','List records as administrator','200','Record list',{errors:[401,403,500]})};
    for (const action of ['hide','unhide']) paths['/api/admin/records/{id}/'+action]={patch:operation('Administration',action==='hide'?'Hide record':'Restore record visibility','200','Record visibility updated',{parameters:[id('id')],errors:[400,401,403,404,500]})};
    spec.tags ||= [];
    for(const name of ['Notifications','Wishlist','Administration']) if(!spec.tags.some(t=>t.name===name)) spec.tags.push({name});
})();
// END FINAL BACKEND OPENAPI
