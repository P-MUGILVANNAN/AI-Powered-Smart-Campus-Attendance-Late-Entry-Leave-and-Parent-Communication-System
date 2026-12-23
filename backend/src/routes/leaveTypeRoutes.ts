import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import * as leaveController from '../controllers/leaveController';

const router = Router();
router.use(authenticate);

router.get('/', leaveController.listLeaveTypes);
router.post('/', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), leaveController.createLeaveType);

export default router;
