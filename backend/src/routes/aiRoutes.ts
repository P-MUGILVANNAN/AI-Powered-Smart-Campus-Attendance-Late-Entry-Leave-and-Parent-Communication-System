import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import * as aiController from '../controllers/aiController';

const router = Router();
router.use(authenticate);

router.get('/status', aiController.getAiStatus);
router.get('/my-insights', authorize('STUDENT', 'SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'CLASS_ADVISOR', 'FACULTY', 'PARENT'), aiController.getMyStudentInsights);
router.get('/metrics', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'), aiController.getModelMetrics);
router.get('/anomalies', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'CLASS_ADVISOR'), aiController.listAnomalies);
router.get('/recommendations', authorize('STUDENT', 'SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'CLASS_ADVISOR', 'FACULTY', 'PARENT'), aiController.listRecommendations);
router.post('/predict/:studentId', authorize('STUDENT', 'SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'CLASS_ADVISOR', 'FACULTY', 'PARENT'), aiController.predictStudentInsights);
router.post('/assistant', aiController.askAssistant);

export default router;
