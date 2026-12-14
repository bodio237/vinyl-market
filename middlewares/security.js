const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');

// Both the local and Docker development environments use HTTP.
function securityHeaders() {
    return helmet({
        contentSecurityPolicy: {
            directives: { upgradeInsecureRequests: null }
        }
    });
}

function createAuthLimiter() {
    return rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 20,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        message: { error: 'Too many authentication attempts. Try again later.' }
    });
}

function validateJwtSecret(secret = process.env.JWT_SECRET) {
    if (typeof secret !== 'string' || Buffer.byteLength(secret.trim(), 'utf8') < 32) {
        throw new Error('JWT_SECRET must contain at least 32 bytes');
    }
}

module.exports = { securityHeaders, createAuthLimiter, validateJwtSecret };
