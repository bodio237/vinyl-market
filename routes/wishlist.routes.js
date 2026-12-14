const express = require('express');
const controller = require('../controllers/wishlist.controller');
const { authenticate } = require('../middlewares/auth.middleware');

const router = express.Router();

router.use(authenticate);

router.get('/', controller.getWishlist);
router.post('/:recordId', controller.addToWishlist);
router.delete('/:recordId', controller.removeFromWishlist);

module.exports = router;
