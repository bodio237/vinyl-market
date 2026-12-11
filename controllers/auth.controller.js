const authService = require('../services/auth.service');

async function register(req, res) {
    const result = await authService.register(req.body || {});
    res.status(201).json(result);
}

async function login(req, res) {
    const result = await authService.login(req.body || {});
    res.status(200).json(result);
}

function me(req, res) {
    res.status(200).json({
        _id: req.user._id,
        username: req.user.username,
        email: req.user.email,
        role: req.user.role
    });
}

module.exports = { register, login, me };
