import { Router } from 'express';
import {
  matchBloodInventoryHandler,
  matchMedicineInventoryHandler,
} from '../controllers/request.controller.js';

const router = Router();

router.get('/blood', matchBloodInventoryHandler);
router.get('/medicine', matchMedicineInventoryHandler);

export default router;

