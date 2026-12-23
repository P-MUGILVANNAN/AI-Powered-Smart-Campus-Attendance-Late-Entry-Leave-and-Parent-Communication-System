import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import * as userController from '../controllers/userController';

const router = Router();
router.use(authenticate);

router.get('/', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), userController.listRoles);
router.put('/:id/permissions', authorize('SUPER_ADMIN'), userController.updateRolePermissions);

export default router;
