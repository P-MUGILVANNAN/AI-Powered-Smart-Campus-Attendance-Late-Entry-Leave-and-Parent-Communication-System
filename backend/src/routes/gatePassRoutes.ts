import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import * as gatePassController from '../controllers/gatePassController';

const router = Router();
router.use(authenticate);

router.get('/', gatePassController.listGatePasses);
router.post('/', authorize('STUDENT'), gatePassController.requestGatePass);
router.patch(
  '/:id/review',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'CLASS_ADVISOR'),
  gatePassController.reviewGatePass
);
router.post(
  '/verify',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'SECURITY'),
  gatePassController.verifyAndUseGatePass
);
router.post(
  '/:id/return',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'SECURITY'),
  gatePassController.recordReturnEntry
);

export default router;
