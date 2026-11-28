import { Router } from 'express';
import {
  approveRequestHandler,
  cancelRequestHandler,
  createRequestHandler,
  fulfilRequestHandler,
  getRequestByIdHandler,
  getRequestTransactionsHandler,
  listRequestsHandler,
  rejectRequestHandler,
} from '../controllers/request.controller.js';
import { authenticate, requireAuth } from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticate, requireAuth);

router.post('/', createRequestHandler);
router.get('/', listRequestsHandler);
router.get('/:id', getRequestByIdHandler);
router.get('/:id/transactions', getRequestTransactionsHandler);

router.patch('/:id/approve', approveRequestHandler);
router.patch('/:id/reject', rejectRequestHandler);
router.patch('/:id/cancel', cancelRequestHandler);
router.patch('/:id/fulfil', fulfilRequestHandler);

export default router;

