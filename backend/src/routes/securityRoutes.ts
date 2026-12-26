import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import * as securityController from '../controllers/securityController';

const router = Router();
router.use(authenticate);

router.get('/', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), securityController.listSecurity);
router.post('/', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), securityController.createSecurity);
router.get('/:id', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), securityController.getSecurityById);
router.put('/:id', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), securityController.updateSecurity);
router.patch('/:id/reset-password', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), securityController.resetSecurityPassword);
router.delete('/:id', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), securityController.deleteSecurity);

export default router;
