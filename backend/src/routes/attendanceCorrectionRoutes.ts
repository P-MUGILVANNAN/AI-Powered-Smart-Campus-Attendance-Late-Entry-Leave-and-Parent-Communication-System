import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import * as attendanceController from '../controllers/attendanceController';

const router = Router();
router.use(authenticate);

router.get(
  '/',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'FACULTY', 'CLASS_ADVISOR'),
  attendanceController.listCorrections
);
router.post(
  '/',
  authorize('FACULTY', 'CLASS_ADVISOR', 'HOD'),
  attendanceController.requestCorrection
);
router.patch(
  '/:id/review',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'),
  attendanceController.reviewCorrection
);

export default router;
