const express = require('express');
const controller = require('../controllers/offer.controller');
const { authenticate } = require('../middlewares/auth.middleware');

const router = express.Router();

router.post(
    '/records/:id/offers',
    authenticate,
    controller.create
);

router.get('/offers/sent', authenticate, controller.sent);

router.get('/offers/received', authenticate, controller.received);

router.patch(
    '/offers/:id/accept',
    authenticate,
    controller.accept
);

router.patch(
    '/offers/:id/reject',
    authenticate,
    controller.reject
);

module.exports = router;
