import { Request, Response } from 'express';
import crypto from 'crypto';
import QRCode from 'qrcode';
import { asyncHandler } from '../utils/asyncHandler';
import { buildPagination, parsePaginationQuery, sendSuccess } from '../utils/ApiResponse';
import { ApiError } from '../utils/ApiError';
import { resolveInstitutionFilter, resolveWriteInstitutionId } from '../middleware/auth';
import {
  assertStudentInDepartmentScope,
  getFacultyDepartmentContext,
  isDepartmentScopedRole,
} from '../utils/departmentAccess';
import {
  AttendanceCorrection,
  AttendancePolicy,
  AttendanceRecord,
  AttendanceSession,
  AttendanceStatusType,
  AuditLog,
  ClassAdvisorAssignment,
  Faculty,
  FacultyAssignment,
  Holiday,
  Notification,
  Parent,
  ParentStudentLink,
  QRSession,
  Student,
  Timetable,
  User,
} from '../models';
import { getStudentAttendanceSummary } from '../services/attendanceCalculationService';
import { emitToInstitution, emitToUser } from '../sockets/socketManager';
import axios from 'axios';
import { env } from '../config/env';

async function refreshStudentPredictionSafe(studentId: string): Promise<void> {
  try {
    const stu = await Student.findById(studentId).lean();
    if (!stu) return;
    const summary = await getStudentAttendanceSummary(stu.institutionId, stu._id, stu.semesterId);
    if (summary.overall.totalConducted < 5) return;
    await axios.post(
      `${env.AI_SERVICE_URL}/predict/attendance-risk`,
      {
        student_id: stu._id.toString(),
        current_attendance_pct: summary.overall.percentage ?? 0,
        total_conducted: summary.overall.totalConducted,
        total_attended: summary.overall.totalAttended,
        total_absent: summary.overall.absentCount,
        required_pct: summary.overall.requiredPercentage,
      },
      { timeout: 3000, headers: { 'x-ai-service-secret': env.AI_SERVICE_SECRET } }
    );
  } catch {
    // Graceful degradation when AI service is unavailable
  }
}

function formatDateString(date: Date): string {
  return date.toISOString().split('T')[0];
}

export const listSessions = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip, sortBy, sortOrder } = parsePaginationQuery(req.query);
  const filter: Record<string, unknown> = resolveInstitutionFilter(req);

  if (req.query.departmentId) filter.departmentId = req.query.departmentId;
  if (req.query.sectionId) filter.sectionId = req.query.sectionId;
  if (req.query.subjectId) filter.subjectId = req.query.subjectId;
  if (req.query.facultyId) filter.facultyId = req.query.facultyId;
  if (req.query.status) filter.status = req.query.status;
  if (req.query.dateString) filter.dateString = req.query.dateString;

  if (req.user?.role === 'FACULTY' || req.user?.role === 'CLASS_ADVISOR') {
    const { faculty, departmentId } = await getFacultyDepartmentContext(req);
    filter.facultyId = faculty._id;
    filter.departmentId = departmentId;
  } else if (req.user?.role === 'HOD') {
    const { departmentId } = await getFacultyDepartmentContext(req);
    filter.departmentId = departmentId;
  } else if (req.user?.role === 'STUDENT') {
    const stu = await Student.findOne({ userId: req.user.userId }).lean();
    filter.status = 'FINALIZED';
    filter.sectionId = stu ? stu.sectionId : null;
  } else if (req.user?.role === 'PARENT') {
    const parent = await Parent.findOne({ userId: req.user.userId }).lean();
    const linkedStudentIds = parent
      ? await ParentStudentLink.find({ parentId: parent._id }).distinct('studentId')
      : [];
    const linkedSections = linkedStudentIds.length
      ? await Student.find({ _id: { $in: linkedStudentIds } }).distinct('sectionId')
      : [];
    filter.status = 'FINALIZED';
    filter.sectionId = { $in: linkedSections };
  }

  const [sessions, total] = await Promise.all([
    AttendanceSession.find(filter)
      .populate('departmentId', 'name code')
      .populate('sectionId', 'name')
      .populate('subjectId', 'name code')
      .populate('facultyId', 'fullName employeeId')
      .populate('submittedBy', 'fullName email role')
      .populate('hodId', 'fullName email role')
      .populate('finalizedBy', 'fullName email role')
      .sort({ [sortBy]: sortOrder })
      .skip(skip)
      .limit(limit)
      .lean(),
    AttendanceSession.countDocuments(filter),
  ]);

  return sendSuccess(
    res,
    sessions,
    'Attendance sessions retrieved',
    200,
    buildPagination(page, limit, total)
  );
});

export const createOrStartSession = asyncHandler(async (req: Request, res: Response) => {
  const {
    departmentId,
    academicYearId,
    semesterId,
    sectionId,
    subjectId,
    timetableId,
    date,
    periodNumber,
    method,
    isSpecialSession,
    topicCovered,
  } = req.body;

  const institutionId = await resolveWriteInstitutionId(req, { departmentId });

  const faculty = await Faculty.findOne({ userId: req.user?.userId });
  let facultyId = faculty?._id?.toString() || (req.body.facultyId ? String(req.body.facultyId) : undefined);

  // Allow Super Admin / College Admin / HOD to start a session by resolving the assigned faculty
  if (!facultyId && ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'].includes(req.user?.role || '')) {
    const subAssign = await FacultyAssignment.findOne({
      institutionId,
      sectionId,
      subjectId,
      status: 'active',
    })
      .select('facultyId')
      .lean();
    if (subAssign) {
      facultyId = subAssign.facultyId.toString();
    } else {
      const ttSlot = await Timetable.findOne({
        institutionId,
        sectionId,
        subjectId,
        status: 'active',
      })
        .select('facultyId')
        .lean();
      if (ttSlot) {
        facultyId = ttSlot.facultyId.toString();
      } else {
        const advAssign = await ClassAdvisorAssignment.findOne({
          institutionId,
          sectionId,
          status: 'active',
        })
          .select('facultyId')
          .lean();
        if (advAssign) {
          facultyId = advAssign.facultyId.toString();
        } else {
          const anyDeptFaculty = await Faculty.findOne({
            institutionId,
            ...(departmentId ? { departmentId } : {}),
            employmentStatus: 'active',
          })
            .select('_id')
            .lean();
          if (anyDeptFaculty) facultyId = anyDeptFaculty._id.toString();
        }
      }
    }
  }

  if (!facultyId) {
    throw ApiError.badRequest(
      'No faculty profile is linked to your account or assigned to this class. Please select a faculty member.'
    );
  }

  // Verify faculty assignment unless admin/HOD
  if (req.user?.role === 'FACULTY' || req.user?.role === 'CLASS_ADVISOR') {
    const assigned = await FacultyAssignment.findOne({
      facultyId,
      sectionId,
      subjectId,
      status: 'active',
    });
    if (!assigned) {
      throw ApiError.forbidden('You are not assigned to this class and subject');
    }
  }

  const sessionDate = date ? new Date(date) : new Date();
  const dateString = formatDateString(sessionDate);

  const duplicateSession = await AttendanceSession.findOne({
    institutionId,
    sectionId,
    subjectId,
    dateString,
    periodNumber,
  }).lean();
  if (duplicateSession) {
    throw ApiError.conflict(
      `An attendance session for this section, subject, and period ${periodNumber} already exists on ${dateString}`
    );
  }

  // Check if date is a holiday
  const holiday = await Holiday.findOne({
    institutionId,
    date: {
      $gte: new Date(`${dateString}T00:00:00.000Z`),
      $lte: new Date(`${dateString}T23:59:59.999Z`),
    },
    affectsAttendance: true,
  });
  if (holiday) {
    throw ApiError.badRequest(`Cannot start attendance on holiday: ${holiday.name}`);
  }

  const eligibleStudents = await Student.find({
    institutionId,
    sectionId,
    accountStatus: 'active',
  })
    .select('_id fullName registerNumber rollNumber')
    .sort({ rollNumber: 1 })
    .lean();

  const session = await AttendanceSession.create({
    institutionId,
    departmentId,
    academicYearId,
    semesterId,
    sectionId,
    subjectId,
    facultyId,
    timetableId,
    date: sessionDate,
    dateString,
    periodNumber,
    method: method || 'MANUAL',
    status: method === 'QR' ? 'ACTIVE' : 'DRAFT',
    isSpecialSession: Boolean(isSpecialSession),
    topicCovered,
    totalEligible: eligibleStudents.length,
    verificationHistory: [
      {
        action: 'CREATED_DRAFT',
        actorUserId: req.user?.userId,
        actorName: req.user?.fullName,
        role: req.user?.role,
        remarks: `Started attendance session for Period ${periodNumber} on ${dateString}`,
        timestamp: new Date(),
      },
    ],
  });

  let qrData: { token: string; qrDataUrl: string; expiresAt: Date } | null = null;

  if (method === 'QR') {
    const policy = await AttendancePolicy.findOne({ institutionId }).lean();
    const expirySeconds = policy?.qrExpirySeconds ?? 60;
    const rotationSeconds = policy?.qrRotationSeconds ?? 20;
    const token = crypto.randomBytes(24).toString('hex');
    const expiresAt = new Date(Date.now() + expirySeconds * 1000);

    await QRSession.create({
      institutionId,
      attendanceSessionId: session._id,
      facultyId,
      currentToken: token,
      rotationIntervalSeconds: rotationSeconds,
      expiresAt,
      isActive: true,
    });

    const qrDataUrl = await QRCode.toDataURL(
      JSON.stringify({ sessionId: session._id.toString(), token })
    );
    qrData = { token, qrDataUrl, expiresAt };
  }

  return sendSuccess(
    res,
    { session, eligibleStudents, qrData },
    'Attendance session started',
    201
  );
});

export const getSessionDetails = asyncHandler(async (req: Request, res: Response) => {
  const session = await AttendanceSession.findOne({
    _id: req.params.id,
    ...resolveInstitutionFilter(req),
  })
    .populate('departmentId', 'name code')
    .populate('sectionId', 'name')
    .populate('subjectId', 'name code')
    .populate('facultyId', 'fullName employeeId')
    .populate('submittedBy', 'fullName email role')
    .populate('hodId', 'fullName email role')
    .populate('finalizedBy', 'fullName email role')
    .lean();

  if (!session) throw ApiError.notFound('Attendance session not found');

  if (isDepartmentScopedRole(req.user?.role)) {
    const { departmentId } = await getFacultyDepartmentContext(req);
    if (session.departmentId._id.toString() !== departmentId.toString()) {
      throw ApiError.forbidden('Access denied. You can only access sessions in your assigned department.');
    }
  }

  const [students, records, qrSession] = await Promise.all([
    Student.find({
      institutionId: session.institutionId,
      sectionId: session.sectionId,
      accountStatus: 'active',
    })
      .select('_id fullName registerNumber rollNumber')
      .sort({ rollNumber: 1 })
      .lean(),
    AttendanceRecord.find({ sessionId: session._id }).lean(),
    QRSession.findOne({ attendanceSessionId: session._id }).lean(),
  ]);

  return sendSuccess(res, { session, students, records, qrSession }, 'Session details retrieved');
});

export const submitManualAttendance = asyncHandler(async (req: Request, res: Response) => {
  const { entries, finalize } = req.body as {
    entries: { studentId: string; status: AttendanceStatusType; remarks?: string }[];
    finalize?: boolean;
  };

  if (finalize && !['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'].includes(req.user?.role || '')) {
    throw ApiError.forbidden('Only an Admin or HOD can approve and finalize attendance');
  }

  const session = await AttendanceSession.findOne({
    _id: req.params.id,
    ...resolveInstitutionFilter(req),
  });
  if (!session) throw ApiError.notFound('Attendance session not found');

  if (isDepartmentScopedRole(req.user?.role)) {
    const { departmentId } = await getFacultyDepartmentContext(req);
    if (session.departmentId._id.toString() !== departmentId.toString()) {
      throw ApiError.forbidden('Access denied. You can only access sessions in your assigned department.');
    }
  }
  if (session.status === 'FINALIZED') {
    throw ApiError.badRequest('Session is already finalized. Use attendance correction instead.');
  }

  let presentCount = 0;
  let absentCount = 0;
  let lateCount = 0;
  let leaveCount = 0;

  for (const entry of entries) {
    await AttendanceRecord.findOneAndUpdate(
      { sessionId: session._id, studentId: entry.studentId },
      {
        $set: {
          institutionId: session.institutionId,
          departmentId: session.departmentId,
          semesterId: session.semesterId,
          sectionId: session.sectionId,
          subjectId: session.subjectId,
          facultyId: session.facultyId,
          date: session.date,
          dateString: session.dateString,
          periodNumber: session.periodNumber,
          status: entry.status,
          markedByMethod: session.method,
          markedAt: new Date(),
          remarks: entry.remarks,
        },
      },
      { upsert: true, new: true }
    );

    if (entry.status === 'PRESENT') presentCount++;
    else if (entry.status === 'ABSENT') absentCount++;
    else if (entry.status === 'LATE') lateCount++;
    else leaveCount++;
  }

  const wasReturned = session.status === 'CORRECTION_REQUIRED' || session.status === 'REJECTED';
  session.presentCount = presentCount;
  session.absentCount = absentCount;
  session.lateCount = lateCount;
  session.leaveCount = leaveCount;
  session.submittedAt = new Date();
  session.submittedBy = req.user?.userId as unknown as typeof session.submittedBy;
  session.status = finalize ? 'FINALIZED' : 'SUBMITTED';
  if (!finalize) {
    session.rejectionReason = undefined;
  }
  if (finalize) {
    session.hodId = req.user?.userId as unknown as typeof session.hodId;
    session.verifiedAt = new Date();
    session.finalizedAt = new Date();
    session.finalizedBy = req.user?.userId as unknown as typeof session.finalizedBy;
  }
  session.verificationHistory.push({
    action: finalize ? 'APPROVED' : wasReturned ? 'RESUBMITTED' : 'SUBMITTED',
    actorUserId: req.user?.userId as unknown as typeof session.facultyId,
    actorName: req.user?.fullName,
    role: req.user?.role,
    remarks: finalize
      ? 'Approved and finalized'
      : wasReturned
      ? 'Corrected and resubmitted for HOD verification'
      : 'Submitted for HOD verification',
    timestamp: new Date(),
  });
  await session.save();

  await AuditLog.create({
    institutionId: session.institutionId,
    actorId: req.user?.userId,
    actorRole: req.user?.role,
    action: finalize ? 'APPROVE_ATTENDANCE' : wasReturned ? 'RESUBMIT_ATTENDANCE' : 'SUBMIT_ATTENDANCE',
    resourceType: 'AttendanceSession',
    resourceId: session._id.toString(),
    description: `${finalize ? 'Approved and finalized' : wasReturned ? 'Resubmitted' : 'Submitted'} attendance for ${session.dateString} Period ${session.periodNumber}`,
  });

  if (!finalize) {
    const [hods, admins] = await Promise.all([
      Faculty.find({
        institutionId: session.institutionId,
        departmentId: session.departmentId,
        isHod: true,
        employmentStatus: 'active',
      })
        .select('userId')
        .lean(),
      User.find({
        institutionId: session.institutionId,
        role: { $in: ['COLLEGE_ADMIN', 'SUPER_ADMIN'] },
        status: 'active',
      })
        .select('_id')
        .lean(),
    ]);

    for (const hod of hods) {
      const notif = await Notification.create({
        institutionId: session.institutionId,
        recipientUserId: hod.userId,
        category: 'SYSTEM',
        title: wasReturned ? 'Attendance Resubmitted for Verification' : 'Attendance Pending HOD Verification',
        message: `${req.user?.fullName || 'Faculty'} ${wasReturned ? 'resubmitted' : 'submitted'} attendance for ${session.dateString} Period ${session.periodNumber}.`,
        priority: 'HIGH',
        actionUrl: '/attendance',
      });
      emitToUser(hod.userId.toString(), 'notification:new', notif);
    }

    for (const adm of admins) {
      const notif = await Notification.create({
        institutionId: session.institutionId,
        recipientUserId: adm._id,
        category: 'SYSTEM',
        title: 'Attendance Pending HOD Verification',
        message: `Attendance for ${session.dateString} Period ${session.periodNumber} is awaiting HOD verification.`,
        priority: 'MEDIUM',
        actionUrl: '/dashboard',
      });
      emitToUser(adm._id.toString(), 'notification:new', notif);
    }
  }

  if (finalize) {
    await notifyParentsOfAbsentees(session._id.toString());
    for (const entry of entries) {
      void refreshStudentPredictionSafe(entry.studentId);
    }
  }

  emitToInstitution(session.institutionId.toString(), 'attendance:updated', {
    sessionId: session._id,
    status: session.status,
  });

  return sendSuccess(
    res,
    session,
    finalize ? 'Attendance finalized successfully' : 'Attendance submitted successfully'
  );
});

export const finalizeSession = asyncHandler(async (req: Request, res: Response) => {
  const session = await AttendanceSession.findOne({
    _id: req.params.id,
    ...resolveInstitutionFilter(req),
  });
  if (!session) throw ApiError.notFound('Attendance session not found');

  if (isDepartmentScopedRole(req.user?.role)) {
    const { departmentId } = await getFacultyDepartmentContext(req);
    if (session.departmentId._id.toString() !== departmentId.toString()) {
      throw ApiError.forbidden('Access denied. You can only access sessions in your assigned department.');
    }
  }
  if (session.status === 'FINALIZED') {
    return sendSuccess(res, session, 'Session already finalized');
  }

  const records = await AttendanceRecord.find({ sessionId: session._id }).lean();
  session.presentCount = records.filter((r) => r.status === 'PRESENT').length;
  session.absentCount = records.filter((r) => r.status === 'ABSENT').length;
  session.lateCount = records.filter((r) => r.status === 'LATE').length;
  session.leaveCount = records.filter((r) =>
    ['APPROVED_LEAVE', 'MEDICAL_LEAVE', 'ON_DUTY', 'EXCUSED'].includes(r.status)
  ).length;

  session.status = 'FINALIZED';
  session.hodId = req.user?.userId as unknown as typeof session.hodId;
  session.verifiedAt = new Date();
  session.finalizedAt = new Date();
  session.finalizedBy = req.user?.userId as unknown as typeof session.finalizedBy;
  session.verificationHistory.push({
    action: 'APPROVED',
    actorUserId: req.user?.userId as unknown as typeof session.facultyId,
    actorName: req.user?.fullName,
    role: req.user?.role,
    remarks: 'Approved and finalized',
    timestamp: new Date(),
  });
  await session.save();

  await QRSession.updateOne({ attendanceSessionId: session._id }, { $set: { isActive: false } });
  await notifyParentsOfAbsentees(session._id.toString());

  for (const rec of records) {
    void refreshStudentPredictionSafe(rec.studentId.toString());
  }

  await AuditLog.create({
    institutionId: session.institutionId,
    actorId: req.user?.userId,
    actorRole: req.user?.role,
    action: 'APPROVE_ATTENDANCE',
    resourceType: 'AttendanceSession',
    resourceId: session._id.toString(),
    description: `Admin approved attendance for ${session.dateString} Period ${session.periodNumber}`,
  });

  return sendSuccess(res, session, 'Attendance session approved and finalized');
});

async function notifyParentsOfAbsentees(sessionId: string): Promise<void> {
  const session = await AttendanceSession.findById(sessionId)
    .populate('subjectId', 'name code')
    .lean();
  if (!session) return;

  const absentRecords = await AttendanceRecord.find({
    sessionId,
    status: 'ABSENT',
  })
    .populate('studentId', 'fullName registerNumber')
    .lean();

  const subjectName = (session.subjectId as { name?: string })?.name || 'Class';

  for (const rec of absentRecords) {
    const stu = rec.studentId as unknown as {
      _id: string;
      fullName: string;
      registerNumber: string;
    };
    const links = await ParentStudentLink.find({
      studentId: stu._id,
      receiveAlerts: true,
    })
      .populate('parentId', 'userId')
      .lean();

    for (const link of links) {
      const parentUserId = (link.parentId as { userId?: { toString(): string } })?.userId;
      if (!parentUserId) continue;

      const notif = await Notification.create({
        institutionId: session.institutionId,
        recipientUserId: parentUserId,
        studentId: stu._id,
        category: 'ABSENCE',
        title: `Absence Alert: ${stu.fullName}`,
        message: `Your child ${stu.fullName} (${stu.registerNumber}) was marked absent for ${subjectName} (Period ${session.periodNumber}) on ${session.dateString}.`,
        priority: 'HIGH',
        actionUrl: '/parent/attendance',
      });

      emitToUser(parentUserId.toString(), 'notification:new', notif);
    }
  }
}

export const rotateQrToken = asyncHandler(async (req: Request, res: Response) => {
  const qrSession = await QRSession.findOne({
    attendanceSessionId: req.params.sessionId,
    isActive: true,
  });
  if (!qrSession) throw ApiError.notFound('Active QR session not found');

  const policy = await AttendancePolicy.findOne({ institutionId: qrSession.institutionId }).lean();
  const expirySeconds = policy?.qrExpirySeconds ?? 60;

  qrSession.previousToken = qrSession.currentToken;
  qrSession.currentToken = crypto.randomBytes(24).toString('hex');
  qrSession.expiresAt = new Date(Date.now() + expirySeconds * 1000);
  await qrSession.save();

  const qrDataUrl = await QRCode.toDataURL(
    JSON.stringify({
      sessionId: qrSession.attendanceSessionId.toString(),
      token: qrSession.currentToken,
    })
  );

  return sendSuccess(
    res,
    {
      token: qrSession.currentToken,
      qrDataUrl,
      expiresAt: qrSession.expiresAt,
    },
    'QR token rotated'
  );
});

export const scanQrAttendance = asyncHandler(async (req: Request, res: Response) => {
  const { sessionId, token } = req.body;
  if (!sessionId || !token) throw ApiError.badRequest('sessionId and token are required');

  const student = await Student.findOne({ userId: req.user?.userId });
  if (!student) throw ApiError.forbidden('Only enrolled students can scan attendance QR');

  const session = await AttendanceSession.findById(sessionId);
  if (!session || session.status !== 'ACTIVE') {
    throw ApiError.badRequest('Attendance session is not active');
  }

  if (student.sectionId.toString() !== session.sectionId.toString()) {
    throw ApiError.forbidden('You are not enrolled in this class section');
  }

  const qrSession = await QRSession.findOne({ attendanceSessionId: session._id });
  if (!qrSession || !qrSession.isActive) {
    throw ApiError.badRequest('QR session has ended');
  }

  if (qrSession.expiresAt < new Date()) {
    qrSession.invalidScanAttempts++;
    await qrSession.save();
    throw ApiError.badRequest('QR code has expired');
  }

  if (qrSession.currentToken !== token && qrSession.previousToken !== token) {
    qrSession.invalidScanAttempts++;
    await qrSession.save();
    throw ApiError.badRequest('Invalid QR token');
  }

  const existing = await AttendanceRecord.findOne({
    sessionId: session._id,
    studentId: student._id,
  });
  if (existing) {
    throw ApiError.conflict('Attendance already recorded for this session');
  }

  const record = await AttendanceRecord.create({
    institutionId: session.institutionId,
    sessionId: session._id,
    studentId: student._id,
    departmentId: session.departmentId,
    semesterId: session.semesterId,
    sectionId: session.sectionId,
    subjectId: session.subjectId,
    facultyId: session.facultyId,
    date: session.date,
    dateString: session.dateString,
    periodNumber: session.periodNumber,
    status: 'PRESENT',
    markedByMethod: 'QR',
    markedAt: new Date(),
  });

  qrSession.scanAttempts++;
  await qrSession.save();

  session.presentCount = await AttendanceRecord.countDocuments({
    sessionId: session._id,
    status: 'PRESENT',
  });
  await session.save();

  emitToInstitution(session.institutionId.toString(), 'qr:attendance-marked', {
    sessionId: session._id,
    studentId: student._id,
    studentName: student.fullName,
    registerNumber: student.registerNumber,
    presentCount: session.presentCount,
  });

  return sendSuccess(res, record, 'Attendance marked successfully via QR', 201);
});

export const getStudentSummaryEndpoint = asyncHandler(async (req: Request, res: Response) => {
  const studentId = req.params.studentId;
  const student = await Student.findById(studentId);
  if (!student) throw ApiError.notFound('Student not found');

  if (req.user?.role !== 'SUPER_ADMIN' && student.institutionId.toString() !== req.user?.institutionId) {
    throw ApiError.forbidden('Access denied');
  }

  if (req.user?.role === 'STUDENT' && student.userId.toString() !== req.user.userId) {
    throw ApiError.forbidden('Access denied');
  }

  if (req.user?.role === 'PARENT') {
    const parent = await Parent.findOne({ userId: req.user.userId }).lean();
    if (!parent) throw ApiError.forbidden('Parent profile not found');
    const link = await ParentStudentLink.findOne({ parentId: parent._id, studentId: student._id }).lean();
    if (!link) throw ApiError.forbidden('You can only access your linked student attendance');
  }

  await assertStudentInDepartmentScope(req, student);

  const summary = await getStudentAttendanceSummary(
    student.institutionId,
    student._id,
    (req.query.semesterId as string) || student.semesterId
  );

  return sendSuccess(res, summary, 'Attendance summary retrieved');
});

export const getMyApprovedRecords = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw ApiError.unauthorized();

  let targetStudent: any = null;
  let children: any[] = [];

  if (req.user.role === 'STUDENT') {
    targetStudent = await Student.findOne({ userId: req.user.userId })
      .populate('departmentId', 'name code')
      .populate('sectionId', 'name')
      .populate('semesterId', 'name number')
      .lean();
  } else if (req.user.role === 'PARENT') {
    const parent = await Parent.findOne({ userId: req.user.userId }).lean();
    if (!parent) throw ApiError.forbidden('Parent profile not found');
    const links = await ParentStudentLink.find({ parentId: parent._id })
      .populate({
        path: 'studentId',
        populate: [
          { path: 'departmentId', select: 'name code' },
          { path: 'sectionId', select: 'name' },
          { path: 'semesterId', select: 'name number' },
        ],
      })
      .lean();
    children = links.map((l) => l.studentId).filter(Boolean);
    const requestedId = typeof req.query.studentId === 'string' ? req.query.studentId : undefined;
    if (requestedId) {
      targetStudent = children.find((c: any) => c._id.toString() === requestedId);
      if (!targetStudent) throw ApiError.forbidden('You can only access your linked student attendance');
    } else {
      targetStudent = children[0] || null;
    }
  }

  if (!targetStudent) {
    return sendSuccess(res, { student: null, children, summary: null, records: [] }, 'No student record found');
  }

  const finalizedSessions = await AttendanceSession.find({
    institutionId: targetStudent.institutionId,
    status: 'FINALIZED',
  })
    .select('_id submittedBy finalizedBy submittedAt finalizedAt')
    .populate('submittedBy', 'fullName')
    .populate('finalizedBy', 'fullName')
    .lean();

  const sessionMap = new Map(finalizedSessions.map((s) => [s._id.toString(), s]));
  const finalizedSessionIds = finalizedSessions.map((s) => s._id);

  const [summary, records] = await Promise.all([
    getStudentAttendanceSummary(targetStudent.institutionId, targetStudent._id, targetStudent.semesterId?._id || targetStudent.semesterId),
    AttendanceRecord.find({
      institutionId: targetStudent.institutionId,
      studentId: targetStudent._id,
      sessionId: { $in: finalizedSessionIds },
    })
      .populate('subjectId', 'name code')
      .populate('facultyId', 'fullName employeeId')
      .sort({ date: -1, periodNumber: -1 })
      .limit(100)
      .lean(),
  ]);

  const enrichedRecords = records.map((r) => {
    const sess = sessionMap.get(r.sessionId.toString());
    return {
      ...r,
      approvalStatus: 'APPROVED',
      approvedBy: (sess?.finalizedBy as { fullName?: string } | undefined)?.fullName || 'Admin',
      approvedAt: sess?.finalizedAt || null,
    };
  });

  return sendSuccess(
    res,
    {
      student: targetStudent,
      children,
      summary,
      records: enrichedRecords,
    },
    'Approved attendance records retrieved'
  );
});

export const requestCorrection = asyncHandler(async (req: Request, res: Response) => {
  const { attendanceRecordId, requestedStatus, reason } = req.body;
  const record = await AttendanceRecord.findById(attendanceRecordId);
  if (!record) throw ApiError.notFound('Attendance record not found');

  const correction = await AttendanceCorrection.create({
    institutionId: record.institutionId,
    attendanceRecordId: record._id,
    sessionId: record.sessionId,
    studentId: record.studentId,
    requestedByUserId: req.user?.userId,
    originalStatus: record.status,
    requestedStatus,
    reason,
    status: 'PENDING',
  });

  return sendSuccess(res, correction, 'Attendance correction requested', 201);
});

export const listCorrections = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip } = parsePaginationQuery(req.query);
  const filter: Record<string, unknown> = resolveInstitutionFilter(req);
  if (req.query.status) filter.status = req.query.status;

  const [items, total] = await Promise.all([
    AttendanceCorrection.find(filter)
      .populate('studentId', 'fullName registerNumber')
      .populate('requestedByUserId', 'fullName email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    AttendanceCorrection.countDocuments(filter),
  ]);

  return sendSuccess(
    res,
    items,
    'Correction requests retrieved',
    200,
    buildPagination(page, limit, total)
  );
});

export const reviewCorrection = asyncHandler(async (req: Request, res: Response) => {
  const { action, reviewRemarks } = req.body;
  if (!['APPROVED', 'REJECTED'].includes(action)) {
    throw ApiError.badRequest('Action must be APPROVED or REJECTED');
  }

  const correction = await AttendanceCorrection.findOne({
    _id: req.params.id,
    ...resolveInstitutionFilter(req),
  });
  if (!correction) throw ApiError.notFound('Correction request not found');
  if (correction.status !== 'PENDING') {
    throw ApiError.badRequest('Correction request has already been reviewed');
  }

  correction.status = action;
  correction.reviewedByUserId = req.user?.userId as unknown as typeof correction.reviewedByUserId;
  correction.reviewedAt = new Date();
  correction.reviewRemarks = reviewRemarks;
  await correction.save();

  if (action === 'APPROVED') {
    await AttendanceRecord.findByIdAndUpdate(correction.attendanceRecordId, {
      $set: {
        status: correction.requestedStatus,
        markedByMethod: 'CORRECTION',
      },
    });
    void refreshStudentPredictionSafe(correction.studentId.toString());
  }

  await AuditLog.create({
    institutionId: correction.institutionId,
    actorId: req.user?.userId,
    actorRole: req.user?.role,
    action: `ATTENDANCE_CORRECTION_${action}`,
    resourceType: 'AttendanceCorrection',
    resourceId: correction._id.toString(),
    description: `Attendance correction ${action.toLowerCase()} (${correction.originalStatus} -> ${correction.requestedStatus})`,
  });

  return sendSuccess(res, correction, `Attendance correction ${action.toLowerCase()}`);
});

export const verifySessionByHod = asyncHandler(async (req: Request, res: Response) => {
  const { action, rejectionReason, remarks } = req.body as {
    action: 'APPROVED' | 'REJECTED' | 'CORRECTION_REQUIRED';
    rejectionReason?: string;
    remarks?: string;
  };

  if (!['APPROVED', 'REJECTED', 'CORRECTION_REQUIRED'].includes(action)) {
    throw ApiError.badRequest('Action must be APPROVED, REJECTED, or CORRECTION_REQUIRED');
  }
  const reasonText = String(rejectionReason || remarks || '').trim();
  if ((action === 'REJECTED' || action === 'CORRECTION_REQUIRED') && !reasonText) {
    throw ApiError.badRequest('A reason or correction note is required when rejecting or requesting corrections');
  }

  const session = await AttendanceSession.findOne({
    _id: req.params.id,
    ...resolveInstitutionFilter(req),
  });
  if (!session) throw ApiError.notFound('Attendance session not found');

  const { departmentId } = await getFacultyDepartmentContext(req);
  if (session.departmentId.toString() !== departmentId.toString()) {
    throw ApiError.forbidden('Access denied. HOD can only verify attendance within their own department.');
  }
  if (session.status === 'FINALIZED') {
    throw ApiError.badRequest('Attendance session is already approved and finalized');
  }

  const records = await AttendanceRecord.find({ sessionId: session._id }).lean();
  session.presentCount = records.filter((r) => r.status === 'PRESENT').length;
  session.absentCount = records.filter((r) => r.status === 'ABSENT').length;
  session.lateCount = records.filter((r) => r.status === 'LATE').length;
  session.leaveCount = records.filter((r) =>
    ['APPROVED_LEAVE', 'MEDICAL_LEAVE', 'ON_DUTY', 'EXCUSED'].includes(r.status)
  ).length;

  const now = new Date();
  session.hodId = req.user?.userId as unknown as typeof session.hodId;
  session.verifiedAt = now;

  if (action === 'APPROVED') {
    session.status = 'FINALIZED';
    session.finalizedAt = now;
    session.finalizedBy = req.user?.userId as unknown as typeof session.finalizedBy;
    session.rejectionReason = undefined;
  } else {
    session.status = action;
    session.rejectionReason = reasonText;
  }

  session.verificationHistory.push({
    action,
    actorUserId: req.user?.userId as unknown as typeof session.facultyId,
    actorName: req.user?.fullName,
    role: req.user?.role,
    remarks: action === 'APPROVED' ? reasonText || 'Verified and approved by HOD' : reasonText,
    timestamp: now,
  });

  await session.save();

  if (action === 'APPROVED') {
    await QRSession.updateOne({ attendanceSessionId: session._id }, { $set: { isActive: false } });
    await notifyParentsOfAbsentees(session._id.toString());
    for (const rec of records) {
      void refreshStudentPredictionSafe(rec.studentId.toString());
    }
  }

  // Notify Faculty and Admin
  const facultyDoc = await Faculty.findById(session.facultyId).select('userId').lean();
  const facultyUserIds = new Set<string>();
  if (session.submittedBy) facultyUserIds.add(session.submittedBy.toString());
  if (facultyDoc?.userId) facultyUserIds.add(facultyDoc.userId.toString());

  const statusTitle =
    action === 'APPROVED'
      ? 'Attendance Approved by HOD'
      : action === 'CORRECTION_REQUIRED'
      ? 'Attendance Correction Requested'
      : 'Attendance Rejected by HOD';
  const statusMsg =
    action === 'APPROVED'
      ? `Your attendance for ${session.dateString} Period ${session.periodNumber} has been verified and approved.`
      : `HOD returned attendance for ${session.dateString} Period ${session.periodNumber}: ${reasonText}`;

  for (const uid of facultyUserIds) {
    const notif = await Notification.create({
      institutionId: session.institutionId,
      recipientUserId: uid,
      category: 'SYSTEM',
      title: statusTitle,
      message: statusMsg,
      priority: action === 'APPROVED' ? 'MEDIUM' : 'HIGH',
      actionUrl: '/attendance',
    });
    emitToUser(uid, 'notification:new', notif);
  }

  const admins = await User.find({
    institutionId: session.institutionId,
    role: { $in: ['COLLEGE_ADMIN', 'SUPER_ADMIN'] },
    status: 'active',
  })
    .select('_id')
    .lean();
  for (const adm of admins) {
    const notif = await Notification.create({
      institutionId: session.institutionId,
      recipientUserId: adm._id,
      category: 'SYSTEM',
      title: `HOD ${action === 'APPROVED' ? 'Approved' : action === 'CORRECTION_REQUIRED' ? 'Requested Correction on' : 'Rejected'} Attendance`,
      message: `${req.user?.fullName || 'HOD'} ${action === 'APPROVED' ? 'verified and approved' : 'returned'} attendance for ${session.dateString} Period ${session.periodNumber}.`,
      priority: 'MEDIUM',
      actionUrl: '/dashboard',
    });
    emitToUser(adm._id.toString(), 'notification:new', notif);
  }

  await AuditLog.create({
    institutionId: session.institutionId,
    actorId: req.user?.userId,
    actorRole: req.user?.role,
    action: `HOD_ATTENDANCE_${action}`,
    resourceType: 'AttendanceSession',
    resourceId: session._id.toString(),
    description: `HOD ${action.toLowerCase()} attendance for ${session.dateString} Period ${session.periodNumber}${reasonText ? `: ${reasonText}` : ''}`,
  });

  emitToInstitution(session.institutionId.toString(), 'attendance:updated', {
    sessionId: session._id,
    status: session.status,
  });

  return sendSuccess(res, session, `Attendance ${action.toLowerCase()}`);
});

export const getAttendanceMonitoring = asyncHandler(async (req: Request, res: Response) => {
  const baseFilter: Record<string, unknown> = resolveInstitutionFilter(req);

  if (req.user?.role === 'HOD') {
    const { departmentId } = await getFacultyDepartmentContext(req);
    baseFilter.departmentId = departmentId;
  } else if (req.query.departmentId) {
    baseFilter.departmentId = req.query.departmentId;
  }

  const queryFilter: Record<string, unknown> = { ...baseFilter };
  if (req.query.sectionId) queryFilter.sectionId = req.query.sectionId;
  if (req.query.subjectId) queryFilter.subjectId = req.query.subjectId;
  if (req.query.facultyId) queryFilter.facultyId = req.query.facultyId;
  if (req.query.dateString) queryFilter.dateString = req.query.dateString;
  if (req.query.status) queryFilter.status = req.query.status;

  const [allForCounts, sessions] = await Promise.all([
    AttendanceSession.find(baseFilter).select('status').lean(),
    AttendanceSession.find(queryFilter)
      .populate('departmentId', 'name code')
      .populate('sectionId', 'name')
      .populate('semesterId', 'name number')
      .populate('subjectId', 'name code')
      .populate('facultyId', 'fullName employeeId')
      .populate('submittedBy', 'fullName email')
      .populate('hodId', 'fullName email')
      .populate('finalizedBy', 'fullName email')
      .sort({ date: -1, periodNumber: -1, createdAt: -1 })
      .limit(100)
      .lean(),
  ]);

  const search = String(req.query.search || '').trim().toLowerCase();
  const filteredSessions = search
    ? sessions.filter((s: any) => {
        const hay = [
          s.departmentId?.name,
          s.departmentId?.code,
          s.sectionId?.name,
          s.subjectId?.name,
          s.subjectId?.code,
          s.facultyId?.fullName,
          s.hodId?.fullName,
          s.finalizedBy?.fullName,
          s.dateString,
          s.rejectionReason,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return hay.includes(search);
      })
    : sessions;

  const summary = {
    totalSubmissions: allForCounts.filter((s) => s.status !== 'DRAFT').length,
    draftCount: allForCounts.filter((s) => s.status === 'DRAFT').length,
    pendingVerification: allForCounts.filter((s) => s.status === 'SUBMITTED').length,
    approved: allForCounts.filter((s) => s.status === 'FINALIZED').length,
    rejected: allForCounts.filter((s) => s.status === 'REJECTED').length,
    correctionRequired: allForCounts.filter((s) => s.status === 'CORRECTION_REQUIRED').length,
  };

  return sendSuccess(res, { summary, sessions: filteredSessions }, 'Attendance monitoring data retrieved');
});
