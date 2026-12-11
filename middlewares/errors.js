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

    const status = err.status || 500;

    if (status === 500) {
        console.error(err);
    }

    res.status(status).json({
        error: status === 500 ? 'Internal server error' : err.message
    });
}

module.exports = {
    HttpError,
    notFound,
    errorHandler
};
