import { Router } from 'express';
import {
  createMedicineBatchHandler,
  listMedicineInventoryHandler,
  getMedicineBatchByIdHandler,
  updateMedicineStockHandler,
  reserveMedicineStockHandler,
  releaseMedicineStockHandler,
} from '../controllers/inventory.controller.js';
import { authenticate, requireAuth, blockUserFromInventory } from '../middleware/auth.middleware.js';

const router = Router();

// Medicine inventory discovery (blocks authenticated normal USER & unapproved HOSPITAL)
router.get('/', authenticate, blockUserFromInventory, listMedicineInventoryHandler);
router.get('/:id', authenticate, blockUserFromInventory, getMedicineBatchByIdHandler);

// Authorized medicine inventory management
router.post('/', authenticate, requireAuth, blockUserFromInventory, createMedicineBatchHandler);
router.patch('/:id/stock', authenticate, requireAuth, blockUserFromInventory, updateMedicineStockHandler);

// Atomic reservation lifecycle endpoints
router.post('/:id/reserve', authenticate, requireAuth, blockUserFromInventory, reserveMedicineStockHandler);
router.post('/:id/release', authenticate, requireAuth, blockUserFromInventory, releaseMedicineStockHandler);

export default router;
