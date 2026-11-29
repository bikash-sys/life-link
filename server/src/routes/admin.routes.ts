import { Router } from 'express';
import {
  listHospitalsHandler,
  getAdminStatsHandler,
  approveHospitalHandler,
  rejectHospitalHandler,
} from '../controllers/admin.controller.js';
import { authenticate, requireAuth, requireRoles } from '../middleware/auth.middleware.js';

const router = Router();

// Enforce authentication and administrative role across all admin routes
router.use(authenticate, requireAuth, requireRoles('ADMIN'));

// Hospital application management endpoints
router.get('/stats', getAdminStatsHandler);
router.get('/hospitals', listHospitalsHandler);
router.post('/hospitals/:id/approve', approveHospitalHandler);
router.post('/hospitals/:id/reject', rejectHospitalHandler);

export default router;
