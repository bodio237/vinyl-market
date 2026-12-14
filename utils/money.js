const { HttpError } = require('../middlewares/errors');

const MAX_AMOUNT = 10000;

function normalizeMoney(value, field = 'amount', min = 0.01) {
    if (
        typeof value !== 'number' ||
        !Number.isFinite(value) ||
        value < min ||
        value > MAX_AMOUNT
    ) {
        throw new HttpError(400, `Invalid ${field}`);
    }

    const cents = Math.round(value * 100);

    if (Math.abs(value * 100 - cents) > 1e-8) {
        throw new HttpError(400, `Invalid ${field}`);
    }

    return cents / 100;
}

function readPrice(value, field) {
    if (typeof value !== 'string' ||
        !/^\d+(\.\d{1,2})?$/.test(value.trim())) {
        throw new HttpError(400, `Invalid ${field}`);
    }

    return normalizeMoney(Number(value.trim()), field, 0);
}

module.exports = {
    MAX_AMOUNT,
    normalizeMoney,
    readPrice
};
