const bcrypt = require('bcryptjs');
const User = require('../models/user.model');
const RefreshToken = require('../models/refreshToken.model');
const { AuthError } = require('./auth.service');

async function changePassword(userId, data) {
    if (!data || typeof data !== 'object' ||
        Array.isArray(data)) {
        throw new AuthError(400, 'Invalid body');
    }

    const allowed = ['currentPassword', 'newPassword'];

    if (Object.keys(data).some(key => !allowed.includes(key))) {
        throw new AuthError(400, 'Forbidden password field');
    }

    const { currentPassword, newPassword } = data;

    if (
        typeof currentPassword !== 'string' ||
        !currentPassword ||
        Buffer.byteLength(currentPassword, 'utf8') > 72 ||
        typeof newPassword !== 'string' ||
        newPassword.length < 8 ||
        Buffer.byteLength(newPassword, 'utf8') > 72
    ) {
        throw new AuthError(400, 'Invalid password format');
    }

    const user = await User.findById(userId)
        .select('+passwordHash');

    if (!user) {
        throw new AuthError(404, 'User not found');
    }

    if (!(await bcrypt.compare(
        currentPassword, user.passwordHash
    ))) {
        throw new AuthError(403, 'Incorrect current password');
    }

    if (currentPassword === newPassword) {
        throw new AuthError(400, 'New password must be different');
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    const nextVersion = (user.sessionVersion ?? 0) + 1;

    const result = await User.updateOne(
        {
            _id: userId,
            passwordHash: user.passwordHash
        },
        {
            $set: { passwordHash },
            $inc: { sessionVersion: 1 }
        }
    );

    if (result.modifiedCount !== 1) {
        throw new AuthError(409, 'Password has already changed');
    }

    try {
        await RefreshToken.updateMany(
            {
                userId,
                revokedAt: null,
                $or: [
                    { sessionVersion: { $lt: nextVersion } },
                    { sessionVersion: { $exists: false } }
                ]
            },
            {
                $set: { revokedAt: new Date() }
            }
        );
    } catch (error) {
        console.error('Refresh token cleanup failed');
    }
}

module.exports = { changePassword };
