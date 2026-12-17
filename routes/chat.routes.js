const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { authenticate } = require('../middlewares/auth.middleware');
const controller = require('../controllers/chat.controller');

const router = express.Router();

const writeLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 60,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: req => String(req.user._id),
    message: {
        error: 'Too many chat requests. Try again later.'
    }
});

router.use(authenticate);

router.post('/', writeLimiter, controller.create);
router.get('/', controller.list);
router.get('/:id', controller.get);
router.get('/:id/messages', controller.messages);
router.post('/:id/messages', writeLimiter, controller.send);

module.exports = router;
