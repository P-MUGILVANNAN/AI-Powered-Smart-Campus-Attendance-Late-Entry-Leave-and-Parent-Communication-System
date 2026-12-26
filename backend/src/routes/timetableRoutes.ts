import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import * as timetableController from '../controllers/timetableController';

const router = Router();
router.use(authenticate);

router.get('/', timetableController.getTimetable);
router.get(
  '/approvals',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'CLASS_ADVISOR'),
  timetableController.listTimetableApprovals
);
router.post(
  '/submit',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'CLASS_ADVISOR'),
  timetableController.submitTimetableForApproval
);
router.patch(
  '/review',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'),
  timetableController.reviewTimetable
);
router.post(
  '/',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'CLASS_ADVISOR'),
  timetableController.createTimetableEntry
);
router.put(
  '/:id',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'CLASS_ADVISOR'),
  timetableController.updateTimetableEntry
);
router.delete(
  '/:id',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'CLASS_ADVISOR'),
  timetableController.deleteTimetableEntry
);
router.post(
  '/exceptions',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'FACULTY'),
  timetableController.createTimetableException
);

export default router;
