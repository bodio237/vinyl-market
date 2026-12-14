const express = require('express');
const controller = require('../controllers/admin.controller');

const {
    authenticate,
    authorize
} = require('../middlewares/auth.middleware');

const router = express.Router();

router.use(authenticate);
router.use(authorize('admin'));

router.get('/records', controller.getRecords);
router.patch('/records/:id/hide', controller.hideRecord);
router.patch('/records/:id/unhide', controller.unhideRecord);

module.exports = router;
