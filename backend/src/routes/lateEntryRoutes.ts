import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import * as lateEntryController from '../controllers/lateEntryController';

const router = Router();
router.use(authenticate);

router.get('/', lateEntryController.listLateEntries);
router.patch('/:id/acknowledge', authorize('PARENT'), lateEntryController.acknowledgeLateEntry);

export default router;
