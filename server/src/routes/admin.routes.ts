import { Router } from 'express';
import {
  listHospitalsHandler,
  getHospitalDetailsHandler,
  getAdminStatsHandler,
  getAdminOverviewHandler,
  approveHospitalHandler,
  rejectHospitalHandler,
  listUsersHandler,
  getUserDetailsHandler,
  updateUserHandler,
  resetUserPasswordHandler,
  deleteUserHandler,
  listAllRequestsAdminHandler,
  getRequestDetailsAdminHandler,
  approveRequestAdminHandler,
  rejectRequestAdminHandler,
  cancelRequestAdminHandler,
} from '../controllers/admin.controller.js';
import { authenticate, requireAuth, requireRoles } from '../middleware/auth.middleware.js';
import { userRepository } from '../repositories/user.repository.js';
import { googleSheetsService } from '../services/googleSheets.service.js';
import { NotFoundError, BadRequestError } from '../errors/appError.js';

const router = Router();

// Enforce authentication and administrative role across all admin routes
router.use(authenticate, requireAuth, requireRoles('ADMIN'));

// System overview & stats
router.get('/stats', getAdminStatsHandler);
router.get('/overview', getAdminOverviewHandler);

// User management endpoints
router.get('/users', listUsersHandler);
router.get('/users/:id', getUserDetailsHandler);
router.patch('/users/:id', updateUserHandler);
router.post('/users/:id/reset-password', resetUserPasswordHandler);
router.delete('/users/:id', deleteUserHandler);

// Hospital application & account management endpoints
router.get('/hospitals', listHospitalsHandler);
router.get('/hospitals/:id', getHospitalDetailsHandler);
router.patch('/hospitals/:id', updateUserHandler);
router.post('/hospitals/:id/approve', approveHospitalHandler);
router.post('/hospitals/:id/reject', rejectHospitalHandler);
router.post('/hospitals/:id/sync', async (req, res, next) => {
  try {
    const hospitalId = String(req.params.id || '');
    const user = await userRepository.findById(hospitalId);
    if (!user || user.role !== 'HOSPITAL') {
      throw new NotFoundError('Hospital account not found');
    }
    if (!user.facilityId) {
      throw new BadRequestError('Hospital has no linked facility to sync');
    }
    const result = await googleSheetsService.syncFacilityFromSheet(user.facilityId);
    res.status(200).json({ status: 'success', data: result });
  } catch (err) {
    next(err);
  }
});

// Global requests management endpoints
router.get('/requests', listAllRequestsAdminHandler);
router.get('/requests/:id', getRequestDetailsAdminHandler);
router.patch('/requests/:id/approve', approveRequestAdminHandler);
router.patch('/requests/:id/reject', rejectRequestAdminHandler);
router.patch('/requests/:id/cancel', cancelRequestAdminHandler);

export default router;
