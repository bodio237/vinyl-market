const mongoose = require('mongoose');
const { AuthError } = require('./auth.service');

function records() {
    return mongoose.connection.db.collection('records');
}

async function getRecords() {
    return records()
        .find(
            { deletedAt: null },
            { projection: { offers: 0 } }
        )
        .sort({ createdAt: -1, _id: -1 })
        .limit(100)
        .toArray();
}

async function setRecordVisibility(recordId, isHidden) {
    if (!mongoose.isObjectIdOrHexString(recordId)) {
        throw new AuthError(400, 'Invalid record ID');
    }

    if (typeof isHidden !== 'boolean') {
        throw new AuthError(400, 'Invalid visibility');
    }

    const record = await records().findOneAndUpdate(
        {
            _id: new mongoose.Types.ObjectId(recordId),
            deletedAt: null
        },
        {
            $set: {
                isHidden,
                updatedAt: new Date()
            }
        },
        {
            returnDocument: 'after',
            includeResultMetadata: false,
            projection: { offers: 0 }
        }
    );

    if (!record) {
        throw new AuthError(404, 'Record not found');
    }

    return record;
}

module.exports = {
    getRecords,
    setRecordVisibility
};
