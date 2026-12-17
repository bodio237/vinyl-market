const id = {
    type: 'string',
    pattern: '^[a-fA-F0-9]{24}$'
};

const participant = {
    type: 'object',
    properties: {
        _id: id,
        username: { type: 'string' }
    }
};

const message = {
    type: 'object',
    properties: {
        _id: id,
        chat: id,
        from: id,
        text: { type: 'string', maxLength: 2000 },
        createdAt: { type: 'string', format: 'date-time' }
    }
};

const chat = {
    type: 'object',
    properties: {
        _id: id,
        record: {
            type: 'object',
            properties: {
                _id: id,
                title: { type: 'string' },
                artist: { type: 'string' }
            }
        },
        buyer: participant,
        seller: participant,
        canSend: { type: 'boolean' },
        lastMessage: {
            allOf: [{ $ref: '#/components/schemas/PrivateMessage' }],
            nullable: true
        },
        createdAt: { type: 'string', format: 'date-time' },
        updatedAt: { type: 'string', format: 'date-time' }
    }
};

function response(description, schema) {
    return {
        description,
        content: {
            'application/json': { schema }
        }
    };
}

const errors = {
    400: { description: 'Invalid input' },
    401: { description: 'Authentication required or session revoked' },
    404: { description: 'Resource unavailable or access denied' },
    409: { description: 'Business rule conflict' },
    429: { description: 'Too many requests' }
};

const chatRef = {
    $ref: '#/components/schemas/PrivateChat'
};

const messageRef = {
    $ref: '#/components/schemas/PrivateMessage'
};

const chatId = {
    name: 'id',
    in: 'path',
    required: true,
    schema: id
};

function operation(summary, options) {
    return {
        tags: ['Private chat'],
        summary,
        security: [{ chatBearer: [] }],
        ...options,
        responses: {
            ...errors,
            ...options.responses
        }
    };
}

function body(name, schema) {
    return {
        required: true,
        content: {
            'application/json': {
                schema: {
                    type: 'object',
                    required: [name],
                    additionalProperties: false,
                    properties: {
                        [name]: schema
                    }
                }
            }
        }
    };
}

function registerChatDocs(openapi) {
    openapi.components ??= {};
    openapi.components.schemas ??= {};
    openapi.components.securitySchemes ??= {};
    openapi.paths ??= {};

    Object.assign(openapi.components.schemas, {
        PrivateChat: chat,
        PrivateMessage: message
    });

    openapi.components.securitySchemes.chatBearer = {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT'
    };

    Object.assign(openapi.paths, {
        '/api/chats': {
            post: operation('Create or retrieve a private chat', {
                requestBody: body('recordId', id),
                responses: {
                    201: response('Chat created', chatRef),
                    200: response('Existing chat', chatRef)
                }
            }),

            get: operation('List my private chats', {
                responses: {
                    200: response('My chats', {
                        type: 'array',
                        items: chatRef
                    })
                }
            })
        },

        '/api/chats/{id}': {
            get: operation('Get a private chat', {
                parameters: [chatId],
                responses: {
                    200: response('Chat details', chatRef)
                }
            })
        },

        '/api/chats/{id}/messages': {
            get: operation('Get chat history', {
                parameters: [chatId],
                responses: {
                    200: response('Chat messages', {
                        type: 'array',
                        items: messageRef
                    })
                }
            }),

            post: operation('Send a private message', {
                parameters: [chatId],
                requestBody: body('text', {
                    type: 'string',
                    minLength: 1,
                    maxLength: 2000
                }),
                responses: {
                    201: response('Message persisted', messageRef)
                }
            })
        }
    });
}

module.exports = { registerChatDocs };
