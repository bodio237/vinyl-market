const authService = require('../services/auth.service');
const tokenService = require('../services/token.service');
const userService = require('../services/user.service');

async function register(req, res) {
    const result = await authService.register(req.body || {});

    result.refreshToken =
        await tokenService.createRefreshToken(
            result.user._id, result.sessionVersion
        );

    delete result.sessionVersion;

    res.status(201).json(result);
}

async function login(req, res) {
    const result = await authService.login(req.body || {});

    result.refreshToken =
        await tokenService.createRefreshToken(
            result.user._id, result.sessionVersion
        );

    delete result.sessionVersion;

    res.status(200).json(result);
}

function me(req, res) {
    res.status(200).json(authService.publicUser(req.user));
}

async function updateProfile(req, res) {
    const user = await userService.updateProfile(
        req.user._id,
        req.body
    );

    res.status(200).json(user);
}

async function refresh(req, res) {
    const result = await tokenService.refresh(
        req.body?.refreshToken
    );

    res.status(200).json(result);
}

async function logout(req, res) {
    await tokenService.logout(req.body?.refreshToken);

    res.status(204).end();
}

module.exports = {
    register,
    login,
    me,
    updateProfile,
    refresh,
    logout
};
