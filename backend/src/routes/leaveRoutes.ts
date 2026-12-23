import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import { uploadMiddleware } from '../middleware/upload';
import * as leaveController from '../controllers/leaveController';

const router = Router();
router.use(authenticate);

router.get('/', leaveController.listLeaves);
router.post(
  '/',
  authorize('STUDENT'),
  uploadMiddleware.single('document'),
  leaveController.applyLeave
);
router.get('/:id/timeline', leaveController.getLeaveTimeline);
router.patch('/:id/parent-confirm', authorize('PARENT'), leaveController.parentConfirmLeave);
router.patch(
  '/:id/review',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'CLASS_ADVISOR'),
  leaveController.reviewLeave
);
router.patch('/:id/withdraw', authorize('STUDENT'), leaveController.withdrawLeave);

export default router;
