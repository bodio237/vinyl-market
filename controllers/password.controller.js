const passwordService = require('../services/password.service');
const { disconnectUserSessions } = require('../sockets');

async function changePassword(req, res) {
    await passwordService.changePassword(
        req.user._id,
        req.body
    );

    disconnectUserSessions(
        req.app.get('io'),
        req.user._id.toString()
    );

    res.status(204).end();
}

module.exports = { changePassword };
