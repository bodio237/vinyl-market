const mongoose = require('mongoose');
const Wishlist = require('../models/wishlist.model');
const { AuthError } = require('./auth.service');

function validateId(id) {
    if (!mongoose.isObjectIdOrHexString(id)) {
        throw new AuthError(400, 'Invalid record ID');
    }

    return new mongoose.Types.ObjectId(id);
}

async function getWishlist(userId) {
    return Wishlist.aggregate([
        {
            $match: {
                userId: new mongoose.Types.ObjectId(userId)
            }
        },
        {
            $lookup: {
                from: 'records',
                localField: 'recordId',
                foreignField: '_id',
                pipeline: [
                    {
                        $match: {
                            deletedAt: null,
                            isHidden: false
                        }
                    },
                    {
                        $project: {
                            title: 1,
                            artist: 1,
                            genre: 1,
                            price: 1,
                            condition: 1,
                            coverImage: 1,
                            status: 1
                        }
                    }
                ],
                as: 'record'
            }
        },
        { $unwind: '$record' },
        { $sort: { createdAt: -1, _id: -1 } }
    ]);
}

async function addToWishlist(userId, recordId) {
    const id = validateId(recordId);

    const record = await mongoose.connection.db
        .collection('records')
        .findOne({
            _id: id,
            deletedAt: null,
            isHidden: false
        });

    if (!record) {
        throw new AuthError(404, 'Record not found');
    }

    await Wishlist.init();

    try {
        const favorite = await Wishlist.create({ userId, recordId: id });

        // A listing may have been deleted between the lookup and insertion.
        const stillExists = await mongoose.connection.db.collection('records').findOne({ _id: id });
        if (!stillExists) {
            await Wishlist.deleteOne({ _id: favorite._id });
            throw new AuthError(404, 'Record not found');
        }
        return favorite;
    } catch (error) {
        if (error.code === 11000) {
            throw new AuthError(409, 'Record already in wishlist');
        }

        throw error;
    }
}

async function removeFromWishlist(userId, recordId) {
    const id = validateId(recordId);

    const result = await Wishlist.deleteOne({
        userId,
        recordId: id
    });

    if (result.deletedCount === 0) {
        throw new AuthError(404, 'Wishlist item not found');
    }
}

module.exports = {
    getWishlist,
    addToWishlist,
    removeFromWishlist
};
