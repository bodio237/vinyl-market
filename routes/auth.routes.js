const express = require('express');
const authController = require('../controllers/auth.controller');
const { authenticate } = require('../middlewares/auth.middleware');

const { loginLimiter, registerLimiter } = require('../middlewares/rateLimit.middleware');
const router = express.Router();

router.post('/register', registerLimiter, authController.register);
router.post('/login', loginLimiter, authController.login);

router.get('/me', authenticate, authController.me);
router.patch('/me', authenticate, authController.updateProfile);

router.post('/refresh', authController.refresh);
router.post('/logout', authController.logout);

module.exports = router;

