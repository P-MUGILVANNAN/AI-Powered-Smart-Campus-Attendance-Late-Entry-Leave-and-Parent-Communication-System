import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import * as timetableController from '../controllers/timetableController';

const router = Router();
router.use(authenticate);

router.get('/', timetableController.getTimetable);
router.post(
  '/',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'),
  timetableController.createTimetableEntry
);
router.put(
  '/:id',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'),
  timetableController.updateTimetableEntry
);
router.delete(
  '/:id',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'),
  timetableController.deleteTimetableEntry
);
router.post(
  '/exceptions',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'FACULTY'),
  timetableController.createTimetableException
);

export default router;
