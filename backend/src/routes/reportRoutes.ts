import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import * as reportController from '../controllers/reportController';

const router = Router();
router.use(authenticate);

router.get(
  '/:type',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'FACULTY', 'CLASS_ADVISOR', 'SECURITY', 'PARENT'),
  reportController.getReportData
);
router.get(
  '/:type/export',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'FACULTY', 'CLASS_ADVISOR', 'SECURITY', 'PARENT'),
  reportController.exportReport
);

export default router;
