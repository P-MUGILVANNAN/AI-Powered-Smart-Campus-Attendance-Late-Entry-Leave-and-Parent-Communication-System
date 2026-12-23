import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import * as gatePassController from '../controllers/gatePassController';

const router = Router();
router.use(authenticate);

router.get('/', gatePassController.listEarlyExits);

export default router;
