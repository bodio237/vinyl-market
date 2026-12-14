const User = require('../models/user.model');
const { AuthError, publicUser } = require('./auth.service');

async function updateProfile(userId, data) {
    if (
        !data ||
        typeof data !== 'object' ||
        Array.isArray(data)
    ) {
        throw new AuthError(400, 'Invalid body');
    }

    const allowed = ['username', 'email'];

    if (Object.keys(data).some(key => !allowed.includes(key))) {
        throw new AuthError(400, 'Forbidden profile field');
    }

    const updates = {};

    if (data.username !== undefined) {
        if (
            typeof data.username !== 'string' ||
            !data.username.trim()
        ) {
            throw new AuthError(400, 'Invalid username');
        }

        updates.username = data.username.trim();
    }

    if (data.email !== undefined) {
        if (
            typeof data.email !== 'string' ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())
        ) {
            throw new AuthError(400, 'Invalid email');
        }

        updates.email = data.email.trim().toLowerCase();
    }

    if (Object.keys(updates).length === 0) {
        throw new AuthError(400, 'No fields to update');
    }

    await User.init();

    try {
        const user = await User.findByIdAndUpdate(
            userId,
            { $set: updates },
            {
                returnDocument: 'after',
                runValidators: true
            }
        );

        if (!user) {
            throw new AuthError(404, 'User not found');
        }

        return publicUser(user);

    } catch (error) {
        if (error.code === 11000) {
            throw new AuthError(409, 'Username or email already exists');
        }

        throw error;
    }
}

module.exports = { updateProfile };

