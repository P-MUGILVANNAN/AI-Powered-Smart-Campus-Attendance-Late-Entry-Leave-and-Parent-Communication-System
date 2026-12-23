import { Request, Response, Router } from 'express';
import { authenticate, authorize, resolveInstitutionFilter } from '../middleware/auth';
import { asyncHandler } from '../utils/asyncHandler';
import { buildPagination, parsePaginationQuery, sendSuccess } from '../utils/ApiResponse';
import { ApiError } from '../utils/ApiError';
import {
  AttendanceRecord,
  LateEntry,
  LeaveApproval,
  ScheduledJob,
  Student,
  StudentEnrollment,
  StudentRiskAssessment,
} from '../models';
import * as attendanceController from '../controllers/attendanceController';
import * as studentController from '../controllers/studentController';
import * as reportController from '../controllers/reportController';
import { uploadMiddleware } from '../middleware/upload';
import { runJobManually } from '../jobs/scheduler';

// 1. /api/v1/enrollments
export const enrollmentRouter = Router();
enrollmentRouter.use(authenticate);

enrollmentRouter.get(
  '/',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'CLASS_ADVISOR'),
  asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, skip } = parsePaginationQuery(req.query);
    const filter: Record<string, unknown> = resolveInstitutionFilter(req);
    if (req.query.studentId) filter.studentId = req.query.studentId;
    if (req.query.sectionId) filter.sectionId = req.query.sectionId;
    if (req.query.semesterId) filter.semesterId = req.query.semesterId;
    if (req.query.status) filter.status = req.query.status;

    const [items, total] = await Promise.all([
      StudentEnrollment.find(filter)
        .populate('studentId', 'fullName registerNumber')
        .populate('departmentId', 'name code')
        .populate('semesterId', 'name number')
        .populate('sectionId', 'name')
        .populate('academicYearId', 'name')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      StudentEnrollment.countDocuments(filter),
    ]);

    return sendSuccess(
      res,
      items,
      'Enrollments retrieved',
      200,
      buildPagination(page, limit, total)
    );
  })
);

enrollmentRouter.post(
  '/transfer-section',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'),
  asyncHandler(async (req: Request, res: Response) => {
    const { studentId, targetSectionId, remarks } = req.body;
    if (!studentId || !targetSectionId) {
      throw ApiError.badRequest('studentId and targetSectionId are required');
    }

    const student = await Student.findOne({
      _id: studentId,
      ...resolveInstitutionFilter(req),
    });
    if (!student) throw ApiError.notFound('Student not found');

    await StudentEnrollment.updateMany(
      { studentId: student._id, status: 'active' },
      { $set: { status: 'transferred', remarks: remarks || 'Section transferred' } }
    );

    student.sectionId = targetSectionId;
    await student.save();

    const enrollment = await StudentEnrollment.create({
      institutionId: student.institutionId,
      studentId: student._id,
      departmentId: student.departmentId,
      programmeId: student.programmeId,
      academicYearId: student.academicYearId,
      semesterId: student.semesterId,
      sectionId: targetSectionId,
      rollNumber: student.rollNumber,
      status: 'active',
      remarks: remarks || 'Section transfer',
    });

    return sendSuccess(res, enrollment, 'Student section transferred successfully', 201);
  })
);

// 2. /api/v1/attendance-sessions (direct resource route)
export const attendanceSessionRouter = Router();
attendanceSessionRouter.use(authenticate);
attendanceSessionRouter.get('/', attendanceController.listSessions);
attendanceSessionRouter.post(
  '/',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'FACULTY', 'CLASS_ADVISOR'),
  attendanceController.createOrStartSession
);
attendanceSessionRouter.get('/:id', attendanceController.getSessionDetails);
attendanceSessionRouter.post(
  '/:id/submit',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'FACULTY', 'CLASS_ADVISOR'),
  attendanceController.submitManualAttendance
);
attendanceSessionRouter.post(
  '/:id/finalize',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'FACULTY', 'CLASS_ADVISOR'),
  attendanceController.finalizeSession
);

// 3. /api/v1/leave-approvals
export const leaveApprovalRouter = Router();
leaveApprovalRouter.use(authenticate);
leaveApprovalRouter.get(
  '/',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'CLASS_ADVISOR'),
  asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, skip } = parsePaginationQuery(req.query);
    const filter: Record<string, unknown> = resolveInstitutionFilter(req);
    if (req.query.leaveApplicationId) filter.leaveApplicationId = req.query.leaveApplicationId;

    const [items, total] = await Promise.all([
      LeaveApproval.find(filter)
        .populate('reviewerUserId', 'fullName role')
        .populate('leaveApplicationId', 'leaveTypeName totalDays status')
        .sort({ actionAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      LeaveApproval.countDocuments(filter),
    ]);

    return sendSuccess(
      res,
      items,
      'Leave approvals retrieved',
      200,
      buildPagination(page, limit, total)
    );
  })
);

// 4. /api/v1/analytics
export const analyticsRouter = Router();
analyticsRouter.use(authenticate);
analyticsRouter.get(
  '/overview',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'FACULTY', 'CLASS_ADVISOR'),
  asyncHandler(async (req: Request, res: Response) => {
    const filter = resolveInstitutionFilter(req);

    const [monthlyTrend, lateTrend, riskBreakdown] = await Promise.all([
      AttendanceRecord.aggregate([
        { $match: filter },
        {
          $group: {
            _id: { $substr: ['$dateString', 0, 7] },
            total: { $sum: 1 },
            attended: {
              $sum: {
                $cond: [
                  { $in: ['$status', ['PRESENT', 'LATE', 'ON_DUTY', 'MEDICAL_LEAVE']] },
                  1,
                  0,
                ],
              },
            },
          },
        },
        { $sort: { _id: 1 } },
        {
          $project: {
            month: '$_id',
            percentage: {
              $cond: [
                { $gt: ['$total', 0] },
                { $round: [{ $multiply: [{ $divide: ['$attended', '$total'] }, 100] }, 1] },
                0,
              ],
            },
          },
        },
      ]),
      LateEntry.aggregate([
        { $match: filter },
        { $group: { _id: '$dateString', count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
        { $limit: 30 },
      ]),
      StudentRiskAssessment.aggregate([
        { $match: filter },
        { $group: { _id: '$riskCategory', count: { $sum: 1 } } },
      ]),
    ]);

    return sendSuccess(
      res,
      { monthlyTrend, lateTrend, riskBreakdown },
      'Analytics retrieved'
    );
  })
);

// 5. /api/v1/jobs
export const jobRouter = Router();
jobRouter.use(authenticate, authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'));
jobRouter.get(
  '/',
  asyncHandler(async (_req: Request, res: Response) => {
    const jobs = await ScheduledJob.find().sort({ jobName: 1 }).lean();
    return sendSuccess(res, jobs, 'Scheduled jobs retrieved');
  })
);
jobRouter.post(
  '/:jobName/run',
  asyncHandler(async (req: Request, res: Response) => {
    const result = await runJobManually(String(req.params.jobName));
    return sendSuccess(res, result, `Job ${req.params.jobName} executed`);
  })
);

// 6. /api/v1/import & /api/v1/export
export const importRouter = Router();
importRouter.use(authenticate, authorize('SUPER_ADMIN', 'COLLEGE_ADMIN'));
importRouter.get('/students/template', studentController.downloadImportTemplate);
importRouter.post('/students', uploadMiddleware.single('file'), studentController.bulkImportStudents);

export const exportRouter = Router();
exportRouter.use(authenticate);
exportRouter.get(
  '/students',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'CLASS_ADVISOR'),
  studentController.exportStudents
);
exportRouter.get(
  '/reports/:type',
  authorize('SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'FACULTY', 'CLASS_ADVISOR', 'SECURITY', 'PARENT'),
  reportController.exportReport
);
