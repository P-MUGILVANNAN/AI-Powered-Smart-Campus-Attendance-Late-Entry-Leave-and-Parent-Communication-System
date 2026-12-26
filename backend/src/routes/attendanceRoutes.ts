import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import * as attendanceController from '../controllers/attendanceController';

const router = Router();
router.use(authenticate);

router.get('/student-summary/:studentId', attendanceController.getStudentSummaryEndpoint);
router.get('/my-records', authorize('STUDENT', 'PARENT'), attendanceController.getMyApprovedRecords);
router.get(
  '/monitoring',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'),
  attendanceController.getAttendanceMonitoring
);
router.get('/sessions', attendanceController.listSessions);
router.post(
  '/sessions',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'FACULTY', 'CLASS_ADVISOR'),
  attendanceController.createOrStartSession
);
router.get('/sessions/:id', attendanceController.getSessionDetails);
router.post(
  '/sessions/:id/submit',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'FACULTY', 'CLASS_ADVISOR'),
  attendanceController.submitManualAttendance
);
router.post(
  '/sessions/:id/verify',
  authorize('HOD'),
  attendanceController.verifySessionByHod
);
router.post(
  '/sessions/:id/finalize',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'),
  attendanceController.finalizeSession
);

export default router;
