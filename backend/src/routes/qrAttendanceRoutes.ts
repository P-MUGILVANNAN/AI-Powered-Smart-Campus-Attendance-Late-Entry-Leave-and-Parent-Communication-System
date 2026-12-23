import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import * as attendanceController from '../controllers/attendanceController';

const router = Router();
router.use(authenticate);

router.post(
  '/rotate/:sessionId',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'FACULTY', 'CLASS_ADVISOR'),
  attendanceController.rotateQrToken
);
router.post('/scan', authorize('STUDENT'), attendanceController.scanQrAttendance);

export default router;
