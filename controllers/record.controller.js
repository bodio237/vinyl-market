const service = require('../services/record.service');

function list(req, res) {
    res.status(200).json(service.list(req.query));
}

function getOne(req, res) {
    res.status(200).json(service.getOne(req.params.id));
}

function create(req, res) {
    res.status(201).json(service.create(req.body));
}

function update(req, res) {
    res.status(200).json(
        service.update(req.params.id, req.body)
    );
}

function remove(req, res) {
    service.remove(req.params.id);
    res.status(204).send();
}

module.exports = { list, getOne, create, update, remove };
