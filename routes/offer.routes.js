const express = require('express');
const controller = require('../controllers/offer.controller');

const router = express.Router();

router.post('/records/:id/offers', controller.create);

router.get('/offers/sent', controller.sent);
router.get('/offers/received', controller.received);

router.patch('/offers/:id/accept', controller.accept);
router.patch('/offers/:id/reject', controller.reject);

module.exports = router;
