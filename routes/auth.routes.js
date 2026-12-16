const express = require('express');
const authController = require('../controllers/auth.controller');
const { authenticate } = require('../middlewares/auth.middleware');

const passwordController = require('../controllers/password.controller');
const { createAuthLimiter } = require('../middlewares/security');

const router = express.Router();

router.patch(
    '/password',
    authenticate,
    createAuthLimiter(),
    passwordController.changePassword
);

router.post('/register', authController.register);
router.post('/login', authController.login);

router.get('/me', authenticate, authController.me);
router.patch('/me', authenticate, authController.updateProfile);

router.post('/refresh', authController.refresh);
router.post('/logout', authController.logout);

module.exports = router;
