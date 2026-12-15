const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/user.model');
const { AuthError } = require('../services/auth.service');

async function authenticate(req, res, next) {
    const authorization = req.headers.authorization || '';
    const match = authorization.match(/^Bearer\s+(\S+)$/i);

    if (!match) {
        return next(new AuthError(401, 'Authentication required'));
    }

    if (!process.env.JWT_SECRET) {
        return next(new Error('JWT_SECRET is missing'));
    }

    let decoded;

    try {
        decoded = jwt.verify(match[1], process.env.JWT_SECRET, {
            algorithms: ['HS256']
        });
    } catch (error) {
        return next(new AuthError(401, 'Invalid or expired token'));
    }

    if (!decoded || !mongoose.isObjectIdOrHexString(decoded.sub)) {
        return next(new AuthError(401, 'Invalid token'));
    }

    try {
        const user = await User.findById(decoded.sub)
            .select('_id username email role sessionVersion');

        if (!user) {
            return next(new AuthError(401, 'User not found'));
        }

        if ((decoded.sessionVersion ?? 0) !==
            (user.sessionVersion ?? 0)) {
            return next(new AuthError(401, 'Session revoked'));
        }

        req.user = user;
        next();
    } catch (error) {
        next(error);
    }
}

function authorize(...roles) {
    return (req, res, next) => {
        if (!req.user) {
            return next(new AuthError(401, 'Authentication required'));
        }

        if (!roles.includes(req.user.role)) {
            return next(new AuthError(403, 'Access forbidden'));
        }

        next();
    };
}

module.exports = { authenticate, authorize };
