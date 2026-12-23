import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import * as lateEntryController from '../controllers/lateEntryController';

const router = Router();
router.use(authenticate);

router.get('/', lateEntryController.listGateEntries);
router.post(
  '/',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'SECURITY'),
  lateEntryController.recordGateEntry
);

export default router;
