const service = require('../services/record.media.service');

async function mine(req, res) {
    const result = await service.mine(req.user?.id, req.query);

    res.set('X-Total-Count', String(result.total));
    res.set('X-Page', String(result.page));
    res.set('X-Limit', String(result.limit));
    res.set('X-Total-Pages', String(
        Math.ceil(result.total / result.limit)
    ));

    res.status(200).json(result.records);
}

async function saveCover(req, res) {
    const result = await service.saveCover(
        req.params.id,
        req.user?.id,
        req.file
    );

    res.status(200).json(result);
}

async function getCover(req, res, next) {
    const file = await service.getCover(req.params.filename);

    res.set('X-Content-Type-Options', 'nosniff');

    res.sendFile(file, error => {
        if (error) next(error);
    });
}

module.exports = { mine, saveCover, getCover };
