const service = require('../services/record.service');

async function list(req, res) {
    const result = await service.list(req.query);

    res.set('X-Total-Count', String(result.total));
    res.set('X-Page', String(result.page));
    res.set('X-Limit', String(result.limit));
    res.set('X-Total-Pages', String(
        Math.ceil(result.total / result.limit)
    ));

    res.status(200).json(result.records);
}

async function getOne(req, res) {
    res.status(200).json(await service.getOne(req.params.id));
}

async function create(req, res) {
    const record = await service.create(
        req.body,
        req.user?.id
    );

    res.status(201).json(record);
}

async function update(req, res) {
    const record = await service.update(
        req.params.id,
        req.body,
        req.user?.id
    );

    res.status(200).json(record);
}

async function remove(req, res) {
    await service.remove(
        req.params.id,
        req.user?.id
    );

    res.status(204).send();
}

module.exports = { list, getOne, create, update, remove };
