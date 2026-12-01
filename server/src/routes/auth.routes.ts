import { Router } from 'express';
import {
  registerHandler,
  registerHospitalHandler,
  loginHandler,
  getMeHandler,
  updateMeHandler,
  changePasswordHandler,
} from '../controllers/auth.controller.js';
import { authenticate, requireAuth } from '../middleware/auth.middleware.js';

const router = Router();

// Public Authentication Endpoints
router.post('/register', registerHandler);
router.post('/register-hospital', registerHospitalHandler);
router.post('/login', loginHandler);

// Protected Identity & Settings Endpoints
router.get('/me', authenticate, requireAuth, getMeHandler);
router.patch('/me', authenticate, requireAuth, updateMeHandler);
router.post('/change-password', authenticate, requireAuth, changePasswordHandler);

export default router;
