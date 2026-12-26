import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import * as facultyController from '../controllers/facultyController';

const router = Router();
router.use(authenticate);

router.get('/my-assignments', authorize('FACULTY', 'CLASS_ADVISOR', 'HOD'), facultyController.getMyAssignments);
router.get('/', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'FACULTY', 'CLASS_ADVISOR'), facultyController.listFaculty);
router.post('/', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), facultyController.createFaculty);
router.post('/assign-subject', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'), facultyController.assignSubject);
router.post('/assign-advisor', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'), facultyController.assignClassAdvisor);
router.get('/:id', facultyController.getFacultyById);
router.put('/:id', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'), facultyController.updateFaculty);
router.patch('/:id/reset-password', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), facultyController.resetFacultyPassword);
router.delete('/:id', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), facultyController.deleteFaculty);

export default router;
