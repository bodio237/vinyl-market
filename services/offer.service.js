const mongoose = require('mongoose');
const Record = require('../models/Record');

const MAX_OFFERS_PER_RECORD = 50;
const eventBus = require('../events/eventBus');
const { normalizeMoney } = require('../utils/money');
const { HttpError } = require('../middlewares/errors');

function checkUser(userId) {
    if (!mongoose.isObjectIdOrHexString(userId)) {
        throw new HttpError(401, 'Authentication required');
    }
}

function checkId(id) {
    if (!mongoose.isObjectIdOrHexString(id)) {
        throw new HttpError(400, 'Invalid ID');
    }
}



function formatOffer(record, offer, status = offer.status,
    updatedAt = offer.updatedAt) {
    return {
        offerId: String(offer._id),
        recordId: String(record._id),
        recordTitle: record.title,
        buyerId: String(offer.buyer),
        sellerId: String(record.seller),
        amount: offer.amount,
        status,
        createdAt: offer.createdAt,
        updatedAt
    };
}

function publish(type, offer) {
    const payload = {
        version: 1,
        type,
        offerId: offer.offerId,
        recordId: offer.recordId,
        recordTitle: offer.recordTitle,
        buyerId: offer.buyerId,
        sellerId: offer.sellerId,
        amount: offer.amount,
        occurredAt: new Date(offer.updatedAt).toISOString()
    };

    eventBus.publish(type, payload);
}

async function create(recordId, buyerId, data) {
    checkUser(buyerId);
    checkId(recordId);

    if (!data || typeof data !== 'object' ||
        Array.isArray(data) ||
        Object.keys(data).some(key => key !== 'amount')) {
        throw new HttpError(400, 'Invalid request body');
    }

    const amount = normalizeMoney(data.amount, 'offer amount');

    const now = new Date();

    const offer = {
        _id: new mongoose.Types.ObjectId(),
        buyer: buyerId,
        amount,
        status: 'pending',
        createdAt: now,
        updatedAt: now
    };

    const record = await Record.findOneAndUpdate(
        {
            _id: recordId,
            seller: { $ne: buyerId },
            status: 'for_sale',
            isHidden: false,
            $nor: [
                {
                    offers: {
                        $elemMatch: {
                            buyer: buyerId,
                            status: 'pending'
                        }
                    }
                }
            ],
            ['offers.' + (MAX_OFFERS_PER_RECORD - 1)]: {
                $exists: false
            }
        },
        { $push: { offers: offer } },
        { returnDocument: 'after', runValidators: true }
    );

    if (!record) {
        const existing = await Record.findOne({
            _id: recordId,
            isHidden: false
        });

        if (!existing) {
            throw new HttpError(404, 'Record not found');
        }

        if (String(existing.seller) === String(buyerId)) {
            throw new HttpError(403, 'Cannot bid on your own record');
        }

        if (existing.status !== 'for_sale') {
            throw new HttpError(409, 'Record is not available');
        }

        if (existing.offers.length >= MAX_OFFERS_PER_RECORD) {
            throw new HttpError(409, 'Maximum number of offers reached');
        }

        if (existing.offers.some(offer =>
            String(offer.buyer) === String(buyerId) &&
            offer.status === 'pending'
        )) {
            throw new HttpError(409, 'You already have a pending offer');
        }

        throw new HttpError(409, 'Record is not available');
    }

    const result = formatOffer(
        record,
        record.offers.id(offer._id)
    );

    publish('offer.created', result);

    return result;
}

async function sent(userId) {
    checkUser(userId);

    const records = await Record.find({
        'offers.buyer': userId
    }).select('title seller offers');

    const offers = records.flatMap(record =>
        record.offers
            .filter(offer =>
                String(offer.buyer) === String(userId)
            )
            .map(offer => formatOffer(record, offer))
    );

    return offers.sort((a, b) => b.createdAt - a.createdAt);
}

async function received(userId) {
    checkUser(userId);

    const records = await Record.find({
        seller: userId
    }).select('title seller offers');

    const offers = records.flatMap(record =>
        record.offers.map(offer => formatOffer(record, offer))
    );

    return offers.sort((a, b) => b.createdAt - a.createdAt);
}

async function decisionError(offerId, sellerId) {
    const record = await Record.findOne({
        'offers._id': offerId
    });

    if (!record) {
        throw new HttpError(404, 'Offer not found');
    }

    if (String(record.seller) !== String(sellerId)) {
        throw new HttpError(403, 'Access denied');
    }

    throw new HttpError(409, 'Offer is no longer available');
}

async function accept(offerId, sellerId) {
    checkUser(sellerId);
    checkId(offerId);

    const id = new mongoose.Types.ObjectId(offerId);
    const now = new Date();

    const previous = await Record.findOneAndUpdate(
        {
            seller: sellerId,
            status: 'for_sale',
            isHidden: false,
            offers: {
                $elemMatch: {
                    _id: id,
                    status: 'pending'
                }
            }
        },
        {
            $set: {
                status: 'sold',
                acceptedOfferId: id,
                'offers.$[chosen].status': 'accepted',
                'offers.$[chosen].updatedAt': now,
                'offers.$[others].status': 'rejected',
                'offers.$[others].updatedAt': now
            }
        },
        {
            returnDocument: 'before',
            runValidators: true,
            arrayFilters: [
                {
                    'chosen._id': id,
                    'chosen.status': 'pending'
                },
                {
                    'others._id': { $ne: id },
                    'others.status': 'pending'
                }
            ]
        }
    );

    if (!previous) {
        await decisionError(id, sellerId);
    }

    const accepted = formatOffer(
        previous,
        previous.offers.id(id),
        'accepted',
        now
    );

    publish('offer.accepted', accepted);

    for (const offer of previous.offers) {
        if (String(offer._id) !== String(id) &&
            offer.status === 'pending') {
            publish(
                'offer.rejected',
                formatOffer(previous, offer, 'rejected', now)
            );
        }
    }

    return accepted;
}

async function reject(offerId, sellerId) {
    checkUser(sellerId);
    checkId(offerId);

    const id = new mongoose.Types.ObjectId(offerId);
    const now = new Date();

    const record = await Record.findOneAndUpdate(
        {
            seller: sellerId,
            status: 'for_sale',
            isHidden: false,
            offers: {
                $elemMatch: {
                    _id: id,
                    status: 'pending'
                }
            }
        },
        {
            $set: {
                'offers.$.status': 'rejected',
                'offers.$.updatedAt': now
            }
        },
        { returnDocument: 'after', runValidators: true }
    );

    if (!record) {
        await decisionError(id, sellerId);
    }

    const result = formatOffer(
        record,
        record.offers.id(id)
    );

    publish('offer.rejected', result);

    return result;
}

module.exports = {
    create,
    sent,
    received,
    accept,
    reject
};
