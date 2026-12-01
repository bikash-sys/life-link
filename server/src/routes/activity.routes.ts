import { Router } from 'express';
import { listActivitiesHandler } from '../controllers/activity.controller.js';

const router = Router();

// Public/Authenticated activity feed discovery
router.get('/', listActivitiesHandler);

export default router;
