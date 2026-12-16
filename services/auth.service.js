const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/user.model');

class AuthError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

function generateToken(user) {
    return jwt.sign(
        {
            role: user.role,
            sessionVersion: user.sessionVersion ?? 0
        },
        process.env.JWT_SECRET,
        {
            subject: user._id.toString(),
            algorithm: 'HS256',
            expiresIn: process.env.JWT_EXPIRES_IN || '1h'
        }
    );
}

function publicUser(user) {
    return {
        _id: user._id,
        username: user.username,
        email: user.email,
        role: user.role
    };
}

async function register(data = {}) {
    const { username, email, password } = data;

    if (
        typeof username !== 'string' ||
        typeof email !== 'string' ||
        typeof password !== 'string' ||
        !username.trim() ||
        !email.trim()
    ) {
        throw new AuthError(400, 'All fields are required');
    }

    const normalizedEmail = email.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        throw new AuthError(400, 'Invalid email address');
    }

    if (password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
        throw new AuthError(400, 'Password must contain at least 8 characters and at most 72 bytes');
    }

    await User.init();

    const existing = await User.findOne({
        $or: [
            { email: normalizedEmail },
            { username: username.trim() }
        ]
    });

    if (existing) {
        throw new AuthError(409, 'Username or email already exists');
    }

    const passwordHash = await bcrypt.hash(password, 12);

    let user;

    try {
        user = await User.create({
            username: username.trim(),
            email: normalizedEmail,
            passwordHash,
            role: 'user'
        });
    } catch (error) {
        if (error.code === 11000) {
            throw new AuthError(409, 'Username or email already exists');
        }
        throw error;
    }

    return {
        user: publicUser(user),
        token: generateToken(user),
        sessionVersion: user.sessionVersion ?? 0
    };
}

async function login(data = {}) {
    const { email, password } = data;

    if (
        typeof email !== 'string' ||
        typeof password !== 'string' ||
        !email.trim() ||
        !password ||
        Buffer.byteLength(password, 'utf8') > 72
    ) {
        throw new AuthError(400, 'Invalid credentials format');
    }

    const user = await User.findOne({
        email: email.trim().toLowerCase()
    }).select('+passwordHash');

    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
        throw new AuthError(401, 'Invalid credentials');
    }

    return {
        user: publicUser(user),
        token: generateToken(user),
        sessionVersion: user.sessionVersion ?? 0
    };
}

module.exports = { register, login, AuthError, generateToken, publicUser };
