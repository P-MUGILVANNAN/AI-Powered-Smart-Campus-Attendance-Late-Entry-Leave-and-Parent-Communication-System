import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import * as parentController from '../controllers/parentController';

const router = Router();
router.use(authenticate);

router.get('/my-children', authorize('PARENT'), parentController.getMyChildren);
router.get('/', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'CLASS_ADVISOR'), parentController.listParents);
router.post('/', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'), parentController.createParent);
router.post('/link-student', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'), parentController.linkStudent);
router.get('/:id', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'CLASS_ADVISOR'), parentController.getParentById);
router.put('/:id', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), parentController.updateParent);
router.patch('/:id/reset-password', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), parentController.resetParentPassword);
router.delete('/:id', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), parentController.deleteParent);

export default router;
