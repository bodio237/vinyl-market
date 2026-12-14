const service = require('../services/wishlist.service');

async function getWishlist(req, res) {
    const items = await service.getWishlist(req.user._id);

    res.status(200).json(items);
}

async function addToWishlist(req, res) {
    const item = await service.addToWishlist(
        req.user._id,
        req.params.recordId
    );

    res.status(201).json(item);
}

async function removeFromWishlist(req, res) {
    await service.removeFromWishlist(
        req.user._id,
        req.params.recordId
    );

    res.status(204).end();
}

module.exports = {
    getWishlist,
    addToWishlist,
    removeFromWishlist
};
