import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import * as comm from '../controllers/communicationController';

export const notificationRouter = Router();
notificationRouter.use(authenticate);
notificationRouter.get('/', comm.listNotifications);
notificationRouter.patch('/read-all', comm.markAllNotificationsRead);
notificationRouter.patch('/:id/read', comm.markNotificationRead);
notificationRouter.patch('/:id/acknowledge', comm.acknowledgeNotification);
notificationRouter.get(
  '/deliveries',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'),
  comm.listDeliveries
);

export const notificationTemplateRouter = Router();
notificationTemplateRouter.use(authenticate, authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'));
notificationTemplateRouter.get('/', comm.listTemplates);
notificationTemplateRouter.post('/', comm.upsertTemplate);

export const announcementRouter = Router();
announcementRouter.use(authenticate);
announcementRouter.get('/', comm.listAnnouncements);
announcementRouter.post(
  '/',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'FACULTY', 'CLASS_ADVISOR'),
  comm.createAnnouncement
);
announcementRouter.put(
  '/:id',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'FACULTY', 'CLASS_ADVISOR'),
  comm.updateAnnouncement
);
announcementRouter.delete(
  '/:id',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'),
  comm.deleteAnnouncement
);

export const conversationRouter = Router();
conversationRouter.use(authenticate);
conversationRouter.get('/', comm.listConversations);
conversationRouter.post('/', comm.createOrGetConversation);
conversationRouter.get('/:conversationId/messages', comm.listMessages);

export const messageRouter = Router();
messageRouter.use(authenticate);
messageRouter.post('/', comm.sendMessage);

export const counsellingRouter = Router();
counsellingRouter.use(authenticate, authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'CLASS_ADVISOR'));
counsellingRouter.get('/', comm.listCounselling);
counsellingRouter.post('/', comm.createCounselling);
counsellingRouter.put('/:id', comm.updateCounselling);
counsellingRouter.delete('/:id', comm.deleteCounselling);
counsellingRouter.get('/:id/follow-ups', comm.getCounsellingFollowUps);
counsellingRouter.post('/:id/follow-ups', comm.addFollowUp);

export const enquiryRouter = Router();
enquiryRouter.post('/', comm.submitEnquiry); // Public contact form
enquiryRouter.get('/', authenticate, authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), comm.listEnquiries);
enquiryRouter.patch('/:id', authenticate, authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'), comm.updateEnquiryStatus);

export const settingRouter = Router();
settingRouter.use(authenticate, authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'));
settingRouter.get('/', comm.getSettings);
settingRouter.put('/', comm.upsertSetting);
settingRouter.post('/reset', comm.resetSetting);

export const auditLogRouter = Router();
auditLogRouter.use(authenticate, authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'));
auditLogRouter.get('/', comm.listAuditLogs);
