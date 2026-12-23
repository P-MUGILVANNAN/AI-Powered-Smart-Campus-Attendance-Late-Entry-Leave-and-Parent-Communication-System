import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import * as aiController from '../controllers/aiController';

const router = Router();
router.use(authenticate);

router.get('/status', aiController.getAiStatus);
router.get('/metrics', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'), aiController.getModelMetrics);
router.get('/anomalies', authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'), aiController.listAnomalies);
router.get('/recommendations', aiController.listRecommendations);
router.post('/predict/:studentId', aiController.predictStudentInsights);
router.post('/assistant', aiController.askAssistant);

export default router;
