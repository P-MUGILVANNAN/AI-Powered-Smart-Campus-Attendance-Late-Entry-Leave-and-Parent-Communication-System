import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/ApiResponse';
import { ApiError } from '../utils/ApiError';
import { getFacultyDepartmentContext } from '../utils/departmentAccess';
import { resolveInstitutionFilter } from '../middleware/auth';
import {
  Announcement,
  AttendanceRecord,
  AttendanceSession,
  Campus,
  ClassAdvisorAssignment,
  Department,
  EarlyExit,
  Faculty,
  FacultyAssignment,
  GateEntry,
  GatePass,
  Institution,
  LateEntry,
  LeaveApplication,
  Notification,
  NotificationDelivery,
  Parent,
  ParentStudentLink,
  Student,
  StudentRiskAssessment,
  Timetable,
  User,
} from '../models';
import { getStudentAttendanceSummary } from '../services/attendanceCalculationService';

export const getDashboardStats = asyncHandler(async (req: Request, res: Response) => {
  const role = req.user?.role;
  const instFilter = resolveInstitutionFilter(req);
  const todayStr = new Date().toISOString().split('T')[0];

  if (role === 'STUDENT') {
    const student = await Student.findOne({ userId: req.user?.userId })
      .populate('departmentId', 'name code')
      .populate('semesterId', 'name number')
      .populate('sectionId', 'name')
      .lean();
    if (!student) {
      return sendSuccess(res, { message: 'Student profile not found' }, 'Dashboard retrieved');
    }

    const [summary, lateEntries, leaves, notifications, risk, timetable] = await Promise.all([
      getStudentAttendanceSummary(student.institutionId, student._id, student.semesterId),
      LateEntry.find({ studentId: student._id }).sort({ date: -1 }).limit(10).lean(),
      LeaveApplication.find({ studentId: student._id }).sort({ createdAt: -1 }).limit(10).lean(),
      Notification.find({ recipientUserId: req.user?.userId }).sort({ createdAt: -1 }).limit(5).lean(),
      StudentRiskAssessment.findOne({ studentId: student._id }).sort({ assessedAt: -1 }).lean(),
      Timetable.find({ sectionId: student.sectionId, semesterId: student.semesterId, status: 'active' })
        .populate('subjectId', 'name code')
        .populate('facultyId', 'fullName')
        .sort({ dayOfWeek: 1, periodNumber: 1 })
        .lean(),
    ]);

    return sendSuccess(
      res,
      {
        role,
        student,
        summary,
        lateEntries,
        leaves,
        notifications,
        risk,
        timetable,
      },
      'Student dashboard retrieved'
    );
  }

  if (role === 'PARENT') {
    const parent = await Parent.findOne({ userId: req.user?.userId }).lean();
    if (!parent) return sendSuccess(res, { role, children: [] }, 'Parent dashboard retrieved');

    const links = await ParentStudentLink.find({ parentId: parent._id })
      .populate({
        path: 'studentId',
        populate: [
          { path: 'departmentId', select: 'name code' },
          { path: 'semesterId', select: 'name number' },
          { path: 'sectionId', select: 'name' },
        ],
      })
      .lean();

    const requestedStudentId = typeof req.query.studentId === 'string' ? req.query.studentId : undefined;
    if (requestedStudentId) {
      const isLinked = links.some(
        (l) => (l.studentId as unknown as { _id: { toString(): string } })?._id?.toString() === requestedStudentId
      );
      if (!isLinked) {
        throw ApiError.forbidden('Access denied. You can only access your linked student.');
      }
    }

    if (links.length === 0) {
      return sendSuccess(
        res,
        {
          role,
          parent,
          children: [],
          selectedChildData: null,
          message: 'No student is linked to your account. Please contact the administrator.',
        },
        'No student is linked to your account. Please contact the administrator.'
      );
    }

    const selectedChildId =
      requestedStudentId ||
      (links[0]?.studentId as unknown as { _id: { toString(): string } })?._id?.toString();

    let selectedChildData = null;
    if (selectedChildId) {
      const child = links.find(
        (l) => (l.studentId as unknown as { _id: { toString(): string } })?._id?.toString() === selectedChildId
      )?.studentId as unknown as {
        _id: string;
        institutionId: string;
        semesterId: string;
      };
      if (child) {
        const [summary, todayRecords, latestGate, lateEntries, leaves, notifications] =
          await Promise.all([
            getStudentAttendanceSummary(child.institutionId, child._id, child.semesterId),
            AttendanceRecord.find({ studentId: child._id, dateString: todayStr })
              .populate('subjectId', 'name code')
              .lean(),
            GateEntry.find({ studentId: child._id }).sort({ timestamp: -1 }).limit(5).lean(),
            LateEntry.find({ studentId: child._id }).sort({ date: -1 }).limit(10).lean(),
            LeaveApplication.find({ studentId: child._id }).sort({ createdAt: -1 }).limit(10).lean(),
            Notification.find({ recipientUserId: req.user?.userId, studentId: child._id })
              .sort({ createdAt: -1 })
              .limit(10)
              .lean(),
          ]);

        selectedChildData = {
          child,
          summary,
          todayRecords,
          latestGate,
          lateEntries,
          leaves,
          notifications,
        };
      }
    }

    return sendSuccess(
      res,
      { role, parent, children: links, selectedChildData },
      'Parent dashboard retrieved'
    );
  }

  if (role === 'SECURITY') {
    const [totalEntriesToday, lateEntriesToday, earlyExitsToday, approvedGatePasses, recentEntries] =
      await Promise.all([
        GateEntry.countDocuments({ ...instFilter, dateString: todayStr, entryType: 'ENTRY' }),
        LateEntry.countDocuments({ ...instFilter, dateString: todayStr }),
        EarlyExit.countDocuments({ ...instFilter, dateString: todayStr }),
        GatePass.countDocuments({ ...instFilter, dateString: todayStr, status: 'APPROVED' }),
        GateEntry.find({ ...instFilter, dateString: todayStr })
          .populate('studentId', 'fullName registerNumber departmentId')
          .sort({ timestamp: -1 })
          .limit(20)
          .lean(),
      ]);

    return sendSuccess(
      res,
      {
        role,
        kpis: { totalEntriesToday, lateEntriesToday, earlyExitsToday, approvedGatePasses },
        recentEntries,
      },
      'Security dashboard retrieved'
    );
  }

  if (role === 'FACULTY' || role === 'CLASS_ADVISOR') {
    const { faculty } = await getFacultyDepartmentContext(req);

    const [assignments, advisorClasses, sessionsToday, pendingLeaves, announcements] =
      await Promise.all([
        FacultyAssignment.find({ facultyId: faculty._id, status: 'active' })
          .populate('subjectId', 'name code')
          .populate('sectionId', 'name')
          .lean(),
        ClassAdvisorAssignment.find({ facultyId: faculty._id, status: 'active' })
          .populate('sectionId', 'name')
          .lean(),
        AttendanceSession.find({ facultyId: faculty._id, dateString: todayStr })
          .populate('subjectId', 'name code')
          .populate('sectionId', 'name')
          .lean(),
        LeaveApplication.countDocuments({
          ...instFilter,
          status: 'PENDING_ADVISOR',
          sectionId: {
            $in: await ClassAdvisorAssignment.find({
              facultyId: faculty._id,
              status: 'active',
            }).distinct('sectionId'),
          },
        }),
        Announcement.find({ ...instFilter, status: 'published' }).sort({ createdAt: -1 }).limit(5).lean(),
      ]);

    return sendSuccess(
      res,
      {
        role,
        faculty,
        kpis: {
          assignedSubjects: assignments.length,
          advisorSections: advisorClasses.length,
          completedSessionsToday: sessionsToday.filter((s) => s.status === 'FINALIZED').length,
          pendingSessionsToday: sessionsToday.filter((s) => s.status !== 'FINALIZED').length,
          pendingLeaveRequests: pendingLeaves,
        },
        assignments,
        advisorClasses,
        sessionsToday,
        announcements,
      },
      'Faculty dashboard retrieved'
    );
  }

  // SUPER_ADMIN, COLLEGE_ADMIN, HOD
  const deptFilter = { ...instFilter };
  if (role === 'HOD') {
    const { departmentId } = await getFacultyDepartmentContext(req);
    deptFilter.departmentId = departmentId;
  }
  const aggDeptFilter: Record<string, unknown> = { ...deptFilter };
  for (const key of ['institutionId', 'departmentId']) {
    if (typeof aggDeptFilter[key] === 'string' && mongoose.isValidObjectId(aggDeptFilter[key])) {
      aggDeptFilter[key] = new mongoose.Types.ObjectId(aggDeptFilter[key] as string);
    }
  }

  const [
    totalInstitutions,
    totalCampuses,
    totalDepartments,
    totalStudents,
    totalFaculty,
    totalParents,
    activeUsers,
    todayPresent,
    todayAbsent,
    todayLate,
    pendingLeaves,
    riskDistribution,
    deptAttendance,
    recentAnnouncements,
    notificationStats,
  ] = await Promise.all([
    Institution.countDocuments({ status: 'active' }),
    Campus.countDocuments(instFilter),
    Department.countDocuments(instFilter),
    Student.countDocuments({ ...deptFilter, accountStatus: 'active' }),
    Faculty.countDocuments({ ...deptFilter, employmentStatus: 'active' }),
    Parent.countDocuments(instFilter),
    User.countDocuments({ ...instFilter, status: 'active' }),
    AttendanceRecord.countDocuments({ ...deptFilter, dateString: todayStr, status: 'PRESENT' }),
    AttendanceRecord.countDocuments({ ...deptFilter, dateString: todayStr, status: 'ABSENT' }),
    LateEntry.countDocuments({ ...deptFilter, dateString: todayStr }),
    LeaveApplication.countDocuments({
      ...deptFilter,
      status: { $in: ['PENDING_PARENT', 'PENDING_ADVISOR', 'PENDING_HOD'] },
    }),
    StudentRiskAssessment.aggregate([
      { $match: aggDeptFilter },
      { $group: { _id: '$riskCategory', count: { $sum: 1 } } },
    ]),
    AttendanceRecord.aggregate([
      { $match: aggDeptFilter },
      {
        $group: {
          _id: '$departmentId',
          total: { $sum: 1 },
          attended: {
            $sum: {
              $cond: [{ $in: ['$status', ['PRESENT', 'LATE', 'ON_DUTY', 'MEDICAL_LEAVE']] }, 1, 0],
            },
          },
        },
      },
      {
        $lookup: {
          from: 'departments',
          localField: '_id',
          foreignField: '_id',
          as: 'dept',
        },
      },
      { $unwind: { path: '$dept', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          departmentName: { $ifNull: ['$dept.name', 'Unknown'] },
          departmentCode: { $ifNull: ['$dept.code', 'N/A'] },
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
    Announcement.find({ ...instFilter, status: 'published' }).sort({ createdAt: -1 }).limit(5).lean(),
    NotificationDelivery.aggregate([
      { $match: aggDeptFilter },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
  ]);

  const totalToday = todayPresent + todayAbsent;
  const todayAttendancePercentage =
    totalToday > 0 ? Number(((todayPresent / totalToday) * 100).toFixed(1)) : null;

  return sendSuccess(
    res,
    {
      role,
      kpis: {
        totalInstitutions,
        totalCampuses,
        totalDepartments,
        totalStudents,
        totalFaculty,
        totalParents,
        activeUsers,
        todayAttendancePercentage,
        todayPresent,
        todayAbsent,
        todayLate,
        pendingLeaves,
      },
      charts: {
        riskDistribution,
        departmentComparison: deptAttendance,
        notificationStats,
      },
      recentAnnouncements,
    },
    'Admin dashboard retrieved'
  );
});
