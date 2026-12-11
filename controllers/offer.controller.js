const service = require('../services/offer.service');

async function create(req, res) {
    const offer = await service.create(
        req.params.id,
        req.user?.id,
        req.body
    );

    res.status(201).json(offer);
}

async function sent(req, res) {
    res.status(200).json(
        await service.sent(req.user?.id)
    );
}

async function received(req, res) {
    res.status(200).json(
        await service.received(req.user?.id)
    );
}

async function accept(req, res) {
    res.status(200).json(
        await service.accept(req.params.id, req.user?.id)
    );
}

async function reject(req, res) {
    res.status(200).json(
        await service.reject(req.params.id, req.user?.id)
    );
}

module.exports = {
    create,
    sent,
    received,
    accept,
    reject
};
