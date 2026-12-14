const express = require('express');
const controller = require('../controllers/record.controller');
const media = require('../controllers/record.media.controller');
const uploadCover = require('../middlewares/upload');
const { authenticate } = require('../middlewares/auth.middleware');

const router = express.Router();

router.get('/', controller.list);
router.get('/mine', authenticate, media.mine);
router.get('/:id', controller.getOne);

router.post('/', authenticate, controller.create);

router.post(
    '/:id/cover',
    authenticate,
    uploadCover,
    media.saveCover
);

router.patch('/:id', authenticate, controller.update);
router.delete('/:id', authenticate, controller.remove);

module.exports = router;
