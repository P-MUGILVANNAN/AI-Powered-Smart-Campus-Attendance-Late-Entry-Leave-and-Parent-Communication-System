import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import path from 'path';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env';
import { swaggerSpec } from './config/swagger';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { sendSuccess } from './utils/ApiResponse';

import authRoutes from './routes/authRoutes';
import userRoutes from './routes/userRoutes';
import roleRoutes from './routes/roleRoutes';
import {
  academicYearRouter,
  batchRouter,
  campusRouter,
  classroomRouter,
  departmentRouter,
  holidayRouter,
  institutionRouter,
  periodRouter,
  programmeRouter,
  sectionRouter,
  semesterRouter,
  subjectRouter,
} from './routes/academicRoutes';
import studentRoutes from './routes/studentRoutes';
import facultyRoutes from './routes/facultyRoutes';
import parentRoutes from './routes/parentRoutes';
import securityRoutes from './routes/securityRoutes';
import timetableRoutes from './routes/timetableRoutes';
import attendanceRoutes from './routes/attendanceRoutes';
import qrAttendanceRoutes from './routes/qrAttendanceRoutes';
import attendanceCorrectionRoutes from './routes/attendanceCorrectionRoutes';
import gateEntryRoutes from './routes/gateEntryRoutes';
import lateEntryRoutes from './routes/lateEntryRoutes';
import leaveRoutes from './routes/leaveRoutes';
import leaveTypeRoutes from './routes/leaveTypeRoutes';
import gatePassRoutes from './routes/gatePassRoutes';
import earlyExitRoutes from './routes/earlyExitRoutes';
import {
  announcementRouter,
  auditLogRouter,
  conversationRouter,
  counsellingRouter,
  enquiryRouter,
  messageRouter,
  notificationRouter,
  notificationTemplateRouter,
  settingRouter,
} from './routes/communicationRoutes';
import dashboardRoutes from './routes/dashboardRoutes';
import reportRoutes from './routes/reportRoutes';
import aiRoutes from './routes/aiRoutes';
import {
  analyticsRouter,
  attendanceSessionRouter,
  enrollmentRouter,
  exportRouter,
  importRouter,
  jobRouter,
  leaveApprovalRouter,
} from './routes/extraRoutes';

export function createApp() {
  const app = express();

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: env.FRONTEND_URL,
      credentials: true,
    })
  );
  app.use(compression());
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  // Rate limiting
  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: env.NODE_ENV === 'production' ? 500 : 5000,
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use('/api/v1', apiLimiter);

  // Static uploads
  app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));

  // Swagger API Docs
  app.use('/api/v1/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

  // Health check
  app.get('/api/v1/health', (_req, res) => {
    return sendSuccess(
      res,
      {
        service: 'CampusSync AI Backend',
        status: 'healthy',
        timestamp: new Date().toISOString(),
        timezone: env.DEFAULT_TIMEZONE,
      },
      'Service is healthy'
    );
  });

  // Mount API routes
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/users', userRoutes);
  app.use('/api/v1/roles', roleRoutes);
  app.use('/api/v1/institutions', institutionRouter);
  app.use('/api/v1/campuses', campusRouter);
  app.use('/api/v1/departments', departmentRouter);
  app.use('/api/v1/programmes', programmeRouter);
  app.use('/api/v1/academic-years', academicYearRouter);
  app.use('/api/v1/batches', batchRouter);
  app.use('/api/v1/semesters', semesterRouter);
  app.use('/api/v1/sections', sectionRouter);
  app.use('/api/v1/subjects', subjectRouter);
  app.use('/api/v1/classrooms', classroomRouter);
  app.use('/api/v1/periods', periodRouter);
  app.use('/api/v1/holidays', holidayRouter);
  app.use('/api/v1/students', studentRoutes);
  app.use('/api/v1/faculty', facultyRoutes);
  app.use('/api/v1/parents', parentRoutes);
  app.use('/api/v1/security', securityRoutes);
  app.use('/api/v1/timetables', timetableRoutes);
  app.use('/api/v1/attendance', attendanceRoutes);
  app.use('/api/v1/qr-attendance', qrAttendanceRoutes);
  app.use('/api/v1/attendance-corrections', attendanceCorrectionRoutes);
  app.use('/api/v1/gate-entries', gateEntryRoutes);
  app.use('/api/v1/late-entries', lateEntryRoutes);
  app.use('/api/v1/leave-types', leaveTypeRoutes);
  app.use('/api/v1/leaves', leaveRoutes);
  app.use('/api/v1/gate-passes', gatePassRoutes);
  app.use('/api/v1/early-exits', earlyExitRoutes);
  app.use('/api/v1/notifications', notificationRouter);
  app.use('/api/v1/notification-templates', notificationTemplateRouter);
  app.use('/api/v1/announcements', announcementRouter);
  app.use('/api/v1/conversations', conversationRouter);
  app.use('/api/v1/messages', messageRouter);
  app.use('/api/v1/counselling', counsellingRouter);
  app.use('/api/v1/enquiries', enquiryRouter);
  app.use('/api/v1/settings', settingRouter);
  app.use('/api/v1/audit-logs', auditLogRouter);
  app.use('/api/v1/dashboard', dashboardRoutes);
  app.use('/api/v1/reports', reportRoutes);
  app.use('/api/v1/ai', aiRoutes);
  app.use('/api/v1/enrollments', enrollmentRouter);
  app.use('/api/v1/attendance-sessions', attendanceSessionRouter);
  app.use('/api/v1/leave-approvals', leaveApprovalRouter);
  app.use('/api/v1/analytics', analyticsRouter);
  app.use('/api/v1/jobs', jobRouter);
  app.use('/api/v1/import', importRouter);
  app.use('/api/v1/export', exportRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
