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

const router = Router();

// Public Authentication Endpoints
router.post('/register', registerHandler);
router.post('/register-hospital', registerHospitalHandler);
router.post('/login', loginHandler);
router.post('/google', googleLoginHandler);

// Protected Identity & Profile Endpoints
router.get('/me', authenticate, requireAuth, getMeHandler);
router.patch('/profile', authenticate, requireAuth, updateProfileHandler);
router.post('/change-password', authenticate, requireAuth, changePasswordHandler);

export default router;
