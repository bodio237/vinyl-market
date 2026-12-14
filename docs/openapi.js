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
