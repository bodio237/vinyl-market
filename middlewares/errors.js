class HttpError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

function notFound(req, res, next) {
    next(new HttpError(404, 'Route not found'));
}

function errorHandler(err, req, res, next) {
    if (res.headersSent) {
        return next(err);
    }

    // Body parser errors must not expose the original request body or parser details.
    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({ error: 'Invalid JSON body' });
    }
    if (err.type === 'entity.too.large') {
        return res.status(413).json({ error: 'Request body too large' });
    }

    // MongoDB and Mongoose errors are translated at the HTTP boundary.
    if (err.code === 11000) {
        return res.status(409).json({ error: 'Resource already exists' });
    }
    if (err.name === 'ValidationError') {
        return res.status(400).json({ error: 'Invalid data' });
    }
    if (err.name === 'CastError') {
        return res.status(400).json({ error: 'Invalid field value' });
    }

    // Preserve the existing status-based contract of HttpError and AuthError.
    const status = err.status ?? err.statusCode;
    if (Number.isInteger(status) && status >= 400 && status < 500) {
        const fallback = require('node:http').STATUS_CODES[status] || 'Invalid request';
        const message = err.type ? fallback : (err.message || fallback);
        return res.status(status).json({ error: message });
    }

    // Unexpected internal errors are logged, not disclosed to the client.
    console.error('Unhandled server error:', err.name, err.message);
    return res.status(500).json({ error: 'Internal server error' });
}

module.exports = {
    HttpError,
    notFound,
    errorHandler
};
