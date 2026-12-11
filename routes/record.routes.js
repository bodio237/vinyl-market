const express = require('express');
const controller = require('../controllers/record.controller');
const media = require('../controllers/record.media.controller');
const uploadCover = require('../middlewares/upload');

const router = express.Router();

router.get('/', controller.list);
router.get('/mine', media.mine);
router.get('/:id', controller.getOne);

router.post('/', controller.create);
router.post('/:id/cover', uploadCover, media.saveCover);

router.patch('/:id', controller.update);
router.delete('/:id', controller.remove);

module.exports = router;
