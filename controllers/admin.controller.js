const service = require('../services/admin.service');

async function getRecords(req, res) {
    const records = await service.getRecords();

    res.status(200).json(records);
}

async function hideRecord(req, res) {
    const record = await service.setRecordVisibility(
        req.params.id,
        true
    );

    res.status(200).json(record);
}

async function unhideRecord(req, res) {
    const record = await service.setRecordVisibility(
        req.params.id,
        false
    );

    res.status(200).json(record);
}

module.exports = {
    getRecords,
    hideRecord,
    unhideRecord
};
