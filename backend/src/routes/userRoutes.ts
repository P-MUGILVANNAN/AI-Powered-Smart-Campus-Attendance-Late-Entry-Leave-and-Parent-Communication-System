import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import * as userController from '../controllers/userController';

const router = Router();
router.use(authenticate);

router.get('/', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'), userController.listUsers);
router.post('/', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), userController.createUser);
router.patch('/:id/status', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), userController.updateUserStatus);

export default router;
