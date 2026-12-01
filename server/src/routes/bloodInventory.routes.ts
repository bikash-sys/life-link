import { Router } from 'express';
import {
  createBloodBatchHandler,
  listBloodInventoryHandler,
  getBloodBatchByIdHandler,
  updateBloodStockHandler,
  reserveBloodStockHandler,
  releaseBloodStockHandler,
} from '../controllers/inventory.controller.js';
import { authenticate, requireAuth, blockUserFromInventory } from '../middleware/auth.middleware.js';

const router = Router();

// Inventory discovery (blocks authenticated normal USER & unapproved HOSPITAL)
router.get('/', authenticate, blockUserFromInventory, listBloodInventoryHandler);
router.get('/:id', authenticate, blockUserFromInventory, getBloodBatchByIdHandler);

// Authorized inventory operations (Facility Staff, Approved Hospital & Admin)
router.post('/', authenticate, requireAuth, blockUserFromInventory, createBloodBatchHandler);
router.patch('/:id/stock', authenticate, requireAuth, blockUserFromInventory, updateBloodStockHandler);

// Atomic reservation lifecycle endpoints
router.post('/:id/reserve', authenticate, requireAuth, blockUserFromInventory, reserveBloodStockHandler);
router.post('/:id/release', authenticate, requireAuth, blockUserFromInventory, releaseBloodStockHandler);

export default router;
