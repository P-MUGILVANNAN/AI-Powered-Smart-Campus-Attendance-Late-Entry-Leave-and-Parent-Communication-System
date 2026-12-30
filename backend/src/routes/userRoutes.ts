import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import * as userController from '../controllers/userController';

const router = Router();
router.use(authenticate);

router.get('/', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'), userController.listUsers);
router.post('/', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'), userController.createUser);
router.get('/:id', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'), userController.getUserById);
router.put('/:id', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), userController.updateUser);
router.patch('/:id/reset-password', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), userController.resetUserPassword);
router.patch('/:id/status', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), userController.updateUserStatus);
router.delete('/:id', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), userController.deleteUser);

export default router;
