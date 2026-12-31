import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import { uploadMiddleware } from '../middleware/upload';
import * as studentController from '../controllers/studentController';

const router = Router();
router.use(authenticate);

router.get(
  '/import-template',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'),
  studentController.downloadImportTemplate
);
router.post(
  '/import',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'),
  uploadMiddleware.single('file'),
  studentController.bulkImportStudents
);
router.get(
  '/export',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'CLASS_ADVISOR'),
  studentController.exportStudents
);
router.post(
  '/promote',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'),
  studentController.promoteStudents
);

router.get(
  '/',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'FACULTY', 'CLASS_ADVISOR', 'SECURITY'),
  studentController.listStudents
);
router.post('/', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'), studentController.createStudent);
router.get('/:id', studentController.getStudentById);
router.get('/:id/details', studentController.getStudentFullDetails);
router.get('/:id/qr-id', studentController.getStudentQrCode);
router.put('/:id', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), studentController.updateStudent);
router.patch('/:id/reset-password', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), studentController.resetStudentPassword);
router.patch('/:id/status', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), studentController.updateStudentStatus);
router.delete('/:id', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), studentController.deleteStudent);

export default router;
