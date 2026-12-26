import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { buildPagination, parsePaginationQuery, sendSuccess } from '../utils/ApiResponse';
import { ApiError } from '../utils/ApiError';
import { resolveInstitutionFilter } from '../middleware/auth';
import { getParentLinkedStudentIds } from '../utils/parentAccess';
import { getFacultyDepartmentContext, isDepartmentScopedRole } from '../utils/departmentAccess';
import {
  ClassAdvisorAssignment,
  Faculty,
  GateEntry,
  LateEntry,
  LateEntryPolicy,
  Notification,
  ParentStudentLink,
  Student,
} from '../models';
import { emitToInstitution, emitToUser } from '../sockets/socketManager';

function getLocalTimeComponents(date: Date, timeZone = 'Asia/Kolkata') {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) map[p.type] = p.value;
  return {
    dateString: `${map.year}-${map.month}-${map.day}`,
    hour: parseInt(map.hour, 10),
    minute: parseInt(map.minute, 10),
  };
}

export const recordGateEntry = asyncHandler(async (req: Request, res: Response) => {
  const { studentId, registerNumber, qrIdToken, verificationMethod, reason, remarks, arrivalTimeOverride } =
    req.body;

  const isSuperAdmin = req.user?.role === 'SUPER_ADMIN';
  const instScope: Record<string, unknown> = {};
  if (!isSuperAdmin) {
    if (!req.user?.institutionId) {
      throw ApiError.forbidden('No institution is assigned to your account.');
    }
    instScope.institutionId = req.user.institutionId;
  } else if (req.body.institutionId || req.user?.institutionId) {
    instScope.institutionId = req.body.institutionId || req.user?.institutionId;
  }

  let student = null;
  if (studentId) {
    student = await Student.findOne({ ...instScope, _id: studentId });
  } else if (qrIdToken) {
    student = await Student.findOne({ ...instScope, qrIdToken: String(qrIdToken).trim() });
  } else if (registerNumber) {
    const normalizedReg = String(registerNumber).trim();
    const escapedReg = normalizedReg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    student = await Student.findOne({
      ...instScope,
      registerNumber: { $regex: new RegExp(`^${escapedReg}$`, 'i') },
    });
  }

  if (!student) throw ApiError.notFound('Student not found');

  const institutionId = student.institutionId.toString();

  const policy = await LateEntryPolicy.findOne({ institutionId }).lean();
  const collegeStart = policy?.collegeStartTime || '09:00';
  const graceMinutes = policy?.gracePeriodMinutes ?? 10;
  const timezone = policy?.timezone || 'Asia/Kolkata';

  const now = arrivalTimeOverride ? new Date(arrivalTimeOverride) : new Date();
  const local = getLocalTimeComponents(now, timezone);

  // Prevent accidental duplicate scan within 5 minutes
  const fiveMinsAgo = new Date(now.getTime() - 5 * 60 * 1000);
  const recentDuplicate = await GateEntry.findOne({
    institutionId,
    studentId: student._id,
    entryType: 'ENTRY',
    timestamp: { $gte: fiveMinsAgo, $lte: now },
  });
  if (recentDuplicate) {
    throw ApiError.conflict('Duplicate gate entry within 5 minutes for this student');
  }

  const [startHour, startMin] = collegeStart.split(':').map(Number);
  const startTotalMin = startHour * 60 + startMin;
  const graceDeadlineMin = startTotalMin + graceMinutes;
  const actualTotalMin = local.hour * 60 + local.minute;

  const isLate = actualTotalMin > graceDeadlineMin;
  const lateMinutes = isLate ? actualTotalMin - startTotalMin : 0;
  const minutesBeyondGrace = isLate ? actualTotalMin - graceDeadlineMin : 0;

  const gateEntry = await GateEntry.create({
    institutionId,
    studentId: student._id,
    registerNumber: student.registerNumber,
    entryType: 'ENTRY',
    timestamp: now,
    dateString: local.dateString,
    isLate,
    lateMinutes,
    recordedByUserId: req.user?.userId,
    verificationMethod: verificationMethod || (qrIdToken ? 'QR_SCAN' : 'REGISTER_SEARCH'),
    remarks,
  });

  let lateEntry = null;
  if (isLate) {
    const monthPrefix = local.dateString.slice(0, 7);
    const monthlyCount =
      (await LateEntry.countDocuments({
        institutionId,
        studentId: student._id,
        dateString: { $regex: `^${monthPrefix}` },
      })) + 1;

    let escalationLevel: 'INFO' | 'WARNING' | 'ADVISOR_REVIEW' | 'HOD_REVIEW' = 'INFO';
    if (monthlyCount >= (policy?.hodReviewThresholdMonthly ?? 7)) {
      escalationLevel = 'HOD_REVIEW';
    } else if (monthlyCount >= (policy?.advisorReviewThresholdMonthly ?? 5)) {
      escalationLevel = 'ADVISOR_REVIEW';
    } else if (monthlyCount >= (policy?.warningThresholdMonthly ?? 3)) {
      escalationLevel = 'WARNING';
    }

    lateEntry = await LateEntry.create({
      institutionId,
      studentId: student._id,
      departmentId: student.departmentId,
      sectionId: student.sectionId,
      gateEntryId: gateEntry._id,
      registerNumber: student.registerNumber,
      date: now,
      dateString: local.dateString,
      expectedArrivalTime: collegeStart,
      actualArrivalTime: now,
      lateDurationMinutes: lateMinutes,
      reason: reason || 'Other',
      remarks,
      recordedByUserId: req.user?.userId,
      notificationStatus: 'SENT',
      escalationLevel,
      monthlyCountAtTime: monthlyCount,
    });

    // Notify Parent
    if (policy?.notifyParentOnLate !== false) {
      const links = await ParentStudentLink.find({
        studentId: student._id,
        receiveAlerts: true,
      })
        .populate('parentId', 'userId')
        .lean();

      for (const link of links) {
        const parentUserId = (link.parentId as { userId?: { toString(): string } })?.userId;
        if (!parentUserId) continue;
        const notif = await Notification.create({
          institutionId,
          recipientUserId: parentUserId,
          studentId: student._id,
          category: 'LATE_ENTRY',
          title: `Late Arrival Alert: ${student.fullName}`,
          message: `Your child ${student.fullName} entered campus at ${String(local.hour).padStart(2, '0')}:${String(local.minute).padStart(2, '0')} on ${local.dateString}, with a delay of ${lateMinutes} minutes. Reason: ${lateEntry.reason}.`,
          priority: escalationLevel === 'INFO' ? 'MEDIUM' : 'HIGH',
          requiresAcknowledgement: true,
          actionUrl: '/parent/late-entries',
        });
        emitToUser(parentUserId.toString(), 'notification:new', notif);
      }
    }

    // Notify Class Advisor
    if (policy?.notifyAdvisorOnLate !== false) {
      const advisors = await ClassAdvisorAssignment.find({
        institutionId,
        sectionId: student.sectionId,
        status: 'active',
      })
        .populate('facultyId', 'userId')
        .lean();

      for (const adv of advisors) {
        const advUserId = (adv.facultyId as { userId?: { toString(): string } })?.userId;
        if (!advUserId) continue;
        const notif = await Notification.create({
          institutionId,
          recipientUserId: advUserId,
          studentId: student._id,
          category: 'LATE_ENTRY',
          title: `Student Late Entry (${escalationLevel})`,
          message: `${student.fullName} (${student.registerNumber}) arrived ${lateMinutes} mins late on ${local.dateString}. Monthly late count: ${monthlyCount}.`,
          priority: escalationLevel === 'INFO' ? 'LOW' : 'HIGH',
          actionUrl: '/late-entries',
        });
        emitToUser(advUserId.toString(), 'notification:new', notif);
      }
    }
  }

  emitToInstitution(institutionId.toString(), 'gate:entry-recorded', {
    gateEntry,
    lateEntry,
    studentName: student.fullName,
  });

  return sendSuccess(
    res,
    { student, gateEntry, lateEntry, minutesBeyondGrace },
    isLate
      ? `Late entry recorded (${lateMinutes} mins after start, ${minutesBeyondGrace} mins beyond grace)`
      : 'Campus entry recorded',
    201
  );
});

export const listGateEntries = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip } = parsePaginationQuery(req.query);
  const filter: Record<string, unknown> = resolveInstitutionFilter(req);
  if (req.query.dateString) filter.dateString = req.query.dateString;
  if (req.query.entryType) filter.entryType = req.query.entryType;
  if (req.query.isLate !== undefined) filter.isLate = req.query.isLate === 'true';

  if (req.user?.role === 'STUDENT') {
    const stu = await Student.findOne({ userId: req.user.userId }).lean();
    filter.studentId = stu ? stu._id : null;
  } else if (req.user?.role === 'PARENT') {
    const { linkedStudentIds } = await getParentLinkedStudentIds(
      req.user.userId,
      req.query.studentId as string | undefined
    );
    filter.studentId = req.query.studentId ? req.query.studentId : { $in: linkedStudentIds };
  } else if (isDepartmentScopedRole(req.user?.role)) {
    const { departmentId, allowedSectionIds } = await getFacultyDepartmentContext(req);
    const stuFilter: Record<string, unknown> = { departmentId };
    if (req.user?.role === 'FACULTY' || req.user?.role === 'CLASS_ADVISOR') {
      stuFilter.sectionId = { $in: allowedSectionIds };
    }
    const deptStudentIds = await Student.find(stuFilter).distinct('_id');
    filter.studentId = { $in: deptStudentIds };
  }

  const [items, total] = await Promise.all([
    GateEntry.find(filter)
      .populate('studentId', 'fullName registerNumber departmentId sectionId')
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    GateEntry.countDocuments(filter),
  ]);

  return sendSuccess(res, items, 'Gate entries retrieved', 200, buildPagination(page, limit, total));
});

export const listLateEntries = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip } = parsePaginationQuery(req.query);
  const filter: Record<string, unknown> = resolveInstitutionFilter(req);

  if (req.query.departmentId) filter.departmentId = req.query.departmentId;
  if (req.query.sectionId) filter.sectionId = req.query.sectionId;
  if (req.query.studentId) filter.studentId = req.query.studentId;
  if (req.query.dateString) filter.dateString = req.query.dateString;
  if (req.query.escalationLevel) filter.escalationLevel = req.query.escalationLevel;

  if (req.user?.role === 'STUDENT') {
    const stu = await Student.findOne({ userId: req.user.userId });
    if (stu) filter.studentId = stu._id;
  } else if (req.user?.role === 'PARENT') {
    const { linkedStudentIds } = await getParentLinkedStudentIds(
      req.user.userId,
      req.query.studentId as string | undefined
    );
    filter.studentId = req.query.studentId ? req.query.studentId : { $in: linkedStudentIds };
  } else if (isDepartmentScopedRole(req.user?.role)) {
    const { departmentId, allowedSectionIds } = await getFacultyDepartmentContext(req);
    filter.departmentId = departmentId;
    if (req.user?.role === 'FACULTY' || req.user?.role === 'CLASS_ADVISOR') {
      if (!req.query.sectionId) {
        filter.sectionId = { $in: allowedSectionIds };
      } else if (!allowedSectionIds.includes(String(req.query.sectionId))) {
        throw ApiError.forbidden('You are not assigned to this section');
      }
    }
  }

  const [items, total] = await Promise.all([
    LateEntry.find(filter)
      .populate('studentId', 'fullName registerNumber')
      .populate('departmentId', 'name code')
      .populate('sectionId', 'name')
      .sort({ date: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    LateEntry.countDocuments(filter),
  ]);

  return sendSuccess(res, items, 'Late entries retrieved', 200, buildPagination(page, limit, total));
});

export const acknowledgeLateEntry = asyncHandler(async (req: Request, res: Response) => {
  const late = await LateEntry.findOneAndUpdate(
    { _id: req.params.id, ...resolveInstitutionFilter(req) },
    { $set: { parentAcknowledged: true, parentAcknowledgedAt: new Date() } },
    { new: true }
  );
  if (!late) throw ApiError.notFound('Late entry not found');
  return sendSuccess(res, late, 'Late entry acknowledged');
});
