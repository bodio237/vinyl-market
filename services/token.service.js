const crypto = require('node:crypto');
const RefreshToken = require('../models/refreshToken.model');
const User = require('../models/user.model');

const {
    AuthError,
    generateToken,
    publicUser
} = require('./auth.service');

const REFRESH_DURATION = 7 * 24 * 60 * 60 * 1000;

function hashToken(token) {
    return crypto
        .createHash('sha256')
        .update(token)
        .digest('hex');
}

function validateToken(token) {
    if (
        typeof token !== 'string' ||
        !/^[a-f0-9]{64}$/.test(token)
    ) {
        throw new AuthError(401, 'Invalid refresh token');
    }
}

async function createRefreshToken(userId) {
    const token = crypto.randomBytes(32).toString('hex');

    await RefreshToken.init();

    await RefreshToken.create({
        userId,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + REFRESH_DURATION)
    });

    return token;
}

async function refresh(token) {
    validateToken(token);

    const stored = await RefreshToken.findOneAndUpdate(
        {
            tokenHash: hashToken(token),
            revokedAt: null,
            expiresAt: { $gt: new Date() }
        },
        {
            $set: { revokedAt: new Date() }
        }
    );

    if (!stored) {
        throw new AuthError(401, 'Invalid or expired refresh token');
    }

    const user = await User.findById(stored.userId);

    if (!user) {
        throw new AuthError(401, 'User not found');
    }

    return {
        user: publicUser(user),
        token: generateToken(user),
        refreshToken: await createRefreshToken(user._id)
    };
}

async function logout(token) {
    validateToken(token);

    await RefreshToken.updateOne(
        {
            tokenHash: hashToken(token),
            revokedAt: null
        },
        {
            $set: { revokedAt: new Date() }
        }
    );
}

module.exports = {
    createRefreshToken,
    refresh,
    logout
};
