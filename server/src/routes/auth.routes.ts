import { Router } from 'express';
import {
  registerHandler,
  registerHospitalHandler,
  loginHandler,
  googleLoginHandler,
  getMeHandler,
  updateProfileHandler,
  changePasswordHandler,
} from '../controllers/auth.controller.js';
import { authenticate, requireAuth } from '../middleware/auth.middleware.js';
import { loginRateLimiter, registrationRateLimiter } from '../middleware/rateLimit.middleware.js';

const router = Router();

// Public Authentication Endpoints
router.post('/register', registrationRateLimiter, registerHandler);
router.post('/register-hospital', registrationRateLimiter, registerHospitalHandler);
router.post('/login', loginRateLimiter, loginHandler);
router.post('/google', loginRateLimiter, googleLoginHandler);

// Protected Identity & Profile Endpoints
router.get('/me', authenticate, requireAuth, getMeHandler);
router.patch('/profile', authenticate, requireAuth, updateProfileHandler);
router.post('/change-password', authenticate, requireAuth, changePasswordHandler);

export default router;
