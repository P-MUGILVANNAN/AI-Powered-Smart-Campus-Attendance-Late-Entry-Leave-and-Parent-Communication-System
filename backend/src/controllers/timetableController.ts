import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/ApiResponse';
import { ApiError } from '../utils/ApiError';
import { resolveInstitutionFilter, resolveWriteInstitutionId } from '../middleware/auth';
import { getParentLinkedStudentIds } from '../utils/parentAccess';
import { getFacultyDepartmentContext, isDepartmentScopedRole } from '../utils/departmentAccess';
import {
  AuditLog,
  ClassAdvisorAssignment,
  Faculty,
  Notification,
  Period,
  Section,
  Semester,
  Student,
  Subject,
  Timetable,
  TimetableException,
} from '../models';
import { emitToUser } from '../sockets/socketManager';

function parseTimeToMinutes(t: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '').trim());
  if (!m) return -1;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return -1;
  return h * 60 + min;
}

function timesOverlap(s1: string, e1: string, s2: string, e2: string): boolean {
  const a1 = parseTimeToMinutes(s1);
  const b1 = parseTimeToMinutes(e1);
  const a2 = parseTimeToMinutes(s2);
  const b2 = parseTimeToMinutes(e2);
  if (a1 < 0 || b1 < 0 || a2 < 0 || b2 < 0) return false;
  return a1 < b2 && a2 < b1;
}

async function assertAdvisorSectionAccess(req: Request, departmentId: string, sectionId: string) {
  if (req.user?.role !== 'CLASS_ADVISOR') return null;
  const { faculty, departmentId: assignedDeptId } = await getFacultyDepartmentContext(req);
  if (departmentId !== assignedDeptId.toString()) {
    throw ApiError.forbidden('Class Advisers can only manage timetables in their assigned department');
  }
  const advAssign = await ClassAdvisorAssignment.findOne({
    facultyId: faculty._id,
    sectionId,
    status: 'active',
  }).lean();
  if (!advAssign) {
    throw ApiError.forbidden('Class Advisers can only manage timetables for their assigned classes/sections');
  }
  return faculty;
}

export const getTimetable = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> = {
    ...resolveInstitutionFilter(req),
    status: 'active',
  };

  if (req.query.sectionId) filter.sectionId = req.query.sectionId;
  if (req.query.departmentId) filter.departmentId = req.query.departmentId;
  if (req.query.academicYearId) filter.academicYearId = req.query.academicYearId;
  if (req.query.facultyId) filter.facultyId = req.query.facultyId;
  if (req.query.semesterId) filter.semesterId = req.query.semesterId;
  if (req.query.dayOfWeek) filter.dayOfWeek = req.query.dayOfWeek;
  if (req.query.approvalStatus) filter.approvalStatus = req.query.approvalStatus;

  const approvedOnlyFilter = {
    $or: [{ approvalStatus: 'APPROVED' }, { approvalStatus: { $exists: false } }],
  };

  if (req.user?.role === 'STUDENT') {
    const stu = await Student.findOne({ userId: req.user.userId });
    if (stu) {
      filter.sectionId = stu.sectionId;
      filter.semesterId = stu.semesterId;
    }
    Object.assign(filter, approvedOnlyFilter);
  } else if (req.user?.role === 'PARENT') {
    const { linkedStudentIds } = await getParentLinkedStudentIds(
      req.user.userId,
      req.query.studentId as string | undefined
    );
    const targetIds = req.query.studentId ? [req.query.studentId] : linkedStudentIds;
    const linkedStudents = await Student.find({ _id: { $in: targetIds } })
      .select('sectionId semesterId')
      .lean();
    const allowedSectionIds = linkedStudents.map((s) => s.sectionId.toString());
    if (req.query.sectionId && !allowedSectionIds.includes(String(req.query.sectionId))) {
      throw ApiError.forbidden('Access denied. You can only view your linked student timetable.');
    }
    filter.sectionId = { $in: linkedStudents.map((s) => s.sectionId) };
    filter.semesterId = { $in: linkedStudents.map((s) => s.semesterId) };
    Object.assign(filter, approvedOnlyFilter);
  } else if (req.user?.role === 'HOD') {
    const { departmentId } = await getFacultyDepartmentContext(req);
    filter.departmentId = departmentId;
  } else if (req.user?.role === 'CLASS_ADVISOR') {
    const { departmentId, allowedSectionIds } = await getFacultyDepartmentContext(req);
    filter.departmentId = departmentId;
    if (req.query.sectionId) {
      if (!allowedSectionIds.includes(String(req.query.sectionId))) {
        throw ApiError.forbidden('You are not assigned to this section');
      }
    } else {
      filter.sectionId = { $in: allowedSectionIds };
    }
  } else if (req.user?.role === 'FACULTY') {
    const { faculty, departmentId, allowedSectionIds } = await getFacultyDepartmentContext(req);
    filter.departmentId = departmentId;
    if (req.query.sectionId && !allowedSectionIds.includes(String(req.query.sectionId))) {
      throw ApiError.forbidden('You are not assigned to this section');
    }
    if (!req.query.sectionId && !req.query.facultyId) {
      filter.facultyId = faculty._id;
    }
    Object.assign(filter, approvedOnlyFilter);
  }

  const entries = await Timetable.find(filter)
    .populate('subjectId', 'name code subjectType')
    .populate('facultyId', 'fullName employeeId')
    .populate('classAdvisorId', 'fullName employeeId')
    .populate('sectionId', 'name')
    .populate('semesterId', 'name number')
    .populate('academicYearId', 'name')
    .populate('classroomId', 'name code building')
    .populate('departmentId', 'name code')
    .populate('hodId', 'fullName')
    .sort({ dayOfWeek: 1, periodNumber: 1 })
    .lean();

  return sendSuccess(res, entries, 'Timetable retrieved');
});

export const createTimetableEntry = asyncHandler(async (req: Request, res: Response) => {
  const {
    departmentId: bodyDepartmentId,
    academicYearId,
    semesterId,
    semesterNumber,
    sectionId,
    dayOfWeek,
    periodId,
    subjectId,
    facultyId,
    classroomId,
    startTime: bodyStartTime,
    endTime: bodyEndTime,
  } = req.body;

  let departmentId = bodyDepartmentId;
  if (!departmentId && sectionId) {
    const secDoc = await Section.findById(sectionId).select('departmentId').lean();
    if (secDoc?.departmentId) departmentId = secDoc.departmentId.toString();
  }
  if (!departmentId && (req.user?.role === 'HOD' || req.user?.role === 'CLASS_ADVISOR')) {
    const ctx = await getFacultyDepartmentContext(req);
    departmentId = ctx.departmentId.toString();
  }

  const institutionId = await resolveWriteInstitutionId(req, { departmentId });

  if (req.user?.role === 'HOD') {
    const { departmentId: hodDeptId } = await getFacultyDepartmentContext(req);
    if (departmentId !== hodDeptId.toString()) {
      throw ApiError.forbidden('HOD can only manage timetables in their own department');
    }
  }
  const advisorFaculty = await assertAdvisorSectionAccess(req, departmentId, sectionId);

  let resolvedSemesterId = semesterId;
  if (!resolvedSemesterId && semesterNumber) {
    const sem = await Semester.findOne({
      institutionId,
      ...(academicYearId ? { academicYearId } : {}),
      number: Number(semesterNumber),
    })
      .select('_id')
      .lean();
    if (!sem) {
      throw ApiError.notFound(`Semester ${semesterNumber} not found for this institution`);
    }
    resolvedSemesterId = sem._id.toString();
  }
  if (!resolvedSemesterId) {
    throw ApiError.badRequest('Semester is required');
  }

  const [period, facultyDoc, subjectDoc] = await Promise.all([
    Period.findById(periodId),
    Faculty.findOne({ _id: facultyId, institutionId }).lean(),
    Subject.findOne({ _id: subjectId, institutionId }).lean(),
  ]);
  if (!period) throw ApiError.notFound('Period configuration not found');
  if (!facultyDoc) throw ApiError.badRequest('Selected faculty does not belong to this institution');
  if (!subjectDoc) throw ApiError.badRequest('Selected subject does not belong to this institution');

  if (req.user?.role === 'CLASS_ADVISOR' || req.user?.role === 'HOD') {
    if (departmentId && facultyDoc.departmentId && facultyDoc.departmentId.toString() !== departmentId.toString()) {
      throw ApiError.forbidden('Cannot assign faculty from another department');
    }
    if (departmentId && subjectDoc.departmentId && subjectDoc.departmentId.toString() !== departmentId.toString()) {
      throw ApiError.forbidden('Cannot assign subject from another department');
    }
  }

  const startTime = (bodyStartTime || period.startTime).trim();
  const endTime = (bodyEndTime || period.endTime).trim();
  const sMin = parseTimeToMinutes(startTime);
  const eMin = parseTimeToMinutes(endTime);
  if (sMin < 0 || eMin < 0 || sMin >= eMin) {
    throw ApiError.badRequest('Invalid start and end times (start time must be earlier than end time)');
  }

  // Check section/period duplicate
  const sectionConflict = await Timetable.findOne({
    institutionId,
    semesterId: resolvedSemesterId,
    sectionId,
    dayOfWeek,
    periodNumber: period.periodNumber,
    status: 'active',
  });
  if (sectionConflict) {
    throw ApiError.conflict(
      `Section already has a class scheduled on ${dayOfWeek} period ${period.periodNumber}`
    );
  }

  // Check faculty double booking (period or overlapping time on same day)
  const sameDayFaculty = await Timetable.find({
    institutionId,
    semesterId: resolvedSemesterId,
    facultyId,
    dayOfWeek,
    status: 'active',
  }).lean();
  for (const slot of sameDayFaculty) {
    if (
      slot.periodNumber === period.periodNumber ||
      timesOverlap(startTime, endTime, slot.startTime, slot.endTime)
    ) {
      throw ApiError.conflict(
        `Faculty is already assigned to another class on ${dayOfWeek} (${slot.startTime}-${slot.endTime})`
      );
    }
  }

  // Check classroom double booking (period or overlapping time on same day)
  if (classroomId) {
    const sameDayRoom = await Timetable.find({
      institutionId,
      semesterId: resolvedSemesterId,
      classroomId,
      dayOfWeek,
      status: 'active',
    }).lean();
    for (const slot of sameDayRoom) {
      if (
        slot.periodNumber === period.periodNumber ||
        timesOverlap(startTime, endTime, slot.startTime, slot.endTime)
      ) {
        throw ApiError.conflict(
          `Classroom is already occupied on ${dayOfWeek} (${slot.startTime}-${slot.endTime})`
        );
      }
    }
  }

  const isAdvisorCreated = req.user?.role === 'CLASS_ADVISOR';
  const initialApprovalStatus = isAdvisorCreated ? 'DRAFT' : 'APPROVED';

  const entry = await Timetable.create({
    institutionId,
    departmentId,
    academicYearId,
    semesterId: resolvedSemesterId,
    sectionId,
    dayOfWeek,
    periodId,
    periodNumber: period.periodNumber,
    startTime,
    endTime,
    subjectId,
    facultyId,
    classroomId: classroomId || undefined,
    classAdvisorId: advisorFaculty?._id,
    approvalStatus: initialApprovalStatus,
    approvalHistory: [
      {
        action: isAdvisorCreated ? 'CREATED_DRAFT' : 'CREATED_APPROVED',
        actorUserId: req.user?.userId,
        actorName: req.user?.fullName,
        role: req.user?.role,
        remarks: isAdvisorCreated ? 'Created timetable draft slot' : 'Created timetable slot',
        timestamp: new Date(),
      },
    ],
  });

  return sendSuccess(res, entry, 'Timetable entry created', 201);
});

export const updateTimetableEntry = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> = {
    _id: req.params.id,
    ...resolveInstitutionFilter(req),
  };
  const existing = await Timetable.findOne(filter);
  if (!existing) throw ApiError.notFound('Timetable entry not found');

  const institutionId = existing.institutionId.toString();
  const departmentId = req.body.departmentId || existing.departmentId.toString();
  const academicYearId = req.body.academicYearId || existing.academicYearId.toString();
  const semesterId = req.body.semesterId || existing.semesterId.toString();
  const sectionId = req.body.sectionId || existing.sectionId.toString();
  const dayOfWeek = req.body.dayOfWeek || existing.dayOfWeek;
  const periodId = req.body.periodId || existing.periodId.toString();
  const subjectId = req.body.subjectId || existing.subjectId.toString();
  const facultyId = req.body.facultyId || existing.facultyId.toString();
  const classroomId = req.body.classroomId !== undefined ? req.body.classroomId : existing.classroomId;

  if (req.user?.role === 'HOD') {
    const { departmentId: hodDeptId } = await getFacultyDepartmentContext(req);
    if (existing.departmentId.toString() !== hodDeptId.toString()) {
      throw ApiError.forbidden('HOD can only update timetables in their own department');
    }
  }
  await assertAdvisorSectionAccess(req, existing.departmentId.toString(), existing.sectionId.toString());

  const period = await Period.findById(periodId);
  if (!period) throw ApiError.notFound('Period configuration not found');

  const startTime = (req.body.startTime || period.startTime).trim();
  const endTime = (req.body.endTime || period.endTime).trim();
  const sMin = parseTimeToMinutes(startTime);
  const eMin = parseTimeToMinutes(endTime);
  if (sMin < 0 || eMin < 0 || sMin >= eMin) {
    throw ApiError.badRequest('Invalid start and end times (start time must be earlier than end time)');
  }

  const sectionConflict = await Timetable.findOne({
    _id: { $ne: existing._id },
    institutionId,
    semesterId,
    sectionId,
    dayOfWeek,
    periodNumber: period.periodNumber,
    status: 'active',
  });
  if (sectionConflict) {
    throw ApiError.conflict(
      `Section already has a class scheduled on ${dayOfWeek} period ${period.periodNumber}`
    );
  }

  const sameDayFaculty = await Timetable.find({
    _id: { $ne: existing._id },
    institutionId,
    semesterId,
    facultyId,
    dayOfWeek,
    status: 'active',
  }).lean();
  for (const slot of sameDayFaculty) {
    if (
      slot.periodNumber === period.periodNumber ||
      timesOverlap(startTime, endTime, slot.startTime, slot.endTime)
    ) {
      throw ApiError.conflict(
        `Faculty is already assigned to another class on ${dayOfWeek} (${slot.startTime}-${slot.endTime})`
      );
    }
  }

  if (classroomId) {
    const sameDayRoom = await Timetable.find({
      _id: { $ne: existing._id },
      institutionId,
      semesterId,
      classroomId,
      dayOfWeek,
      status: 'active',
    }).lean();
    for (const slot of sameDayRoom) {
      if (
        slot.periodNumber === period.periodNumber ||
        timesOverlap(startTime, endTime, slot.startTime, slot.endTime)
      ) {
        throw ApiError.conflict(
          `Classroom is already occupied on ${dayOfWeek} (${slot.startTime}-${slot.endTime})`
        );
      }
    }
  }

  const updated = await Timetable.findByIdAndUpdate(
    existing._id,
    {
      $set: {
        departmentId,
        academicYearId,
        semesterId,
        sectionId,
        dayOfWeek,
        periodId,
        periodNumber: period.periodNumber,
        startTime,
        endTime,
        subjectId,
        facultyId,
        classroomId: classroomId || undefined,
        ...(req.user?.role === 'CLASS_ADVISOR' ? { approvalStatus: 'DRAFT', rejectionReason: undefined } : {}),
      },
      $push: {
        approvalHistory: {
          action: 'UPDATED',
          actorUserId: req.user?.userId,
          actorName: req.user?.fullName,
          role: req.user?.role,
          remarks: 'Updated timetable slot',
          timestamp: new Date(),
        },
      },
    },
    { new: true, runValidators: true }
  );

  return sendSuccess(res, updated, 'Timetable entry updated');
});

export const deleteTimetableEntry = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> = {
    _id: req.params.id,
    ...resolveInstitutionFilter(req),
  };
  const existing = await Timetable.findOne(filter);
  if (!existing) throw ApiError.notFound('Timetable entry not found');

  if (req.user?.role === 'HOD') {
    const { departmentId: hodDeptId } = await getFacultyDepartmentContext(req);
    if (existing.departmentId.toString() !== hodDeptId.toString()) {
      throw ApiError.forbidden('HOD can only delete timetables in their own department');
    }
  }
  await assertAdvisorSectionAccess(req, existing.departmentId.toString(), existing.sectionId.toString());

  await Timetable.findByIdAndDelete(existing._id);
  return sendSuccess(res, null, 'Timetable entry deleted');
});

export const submitTimetableForApproval = asyncHandler(async (req: Request, res: Response) => {
  const { academicYearId, semesterId, sectionId, departmentId } = req.body;
  if (!semesterId || !sectionId) {
    throw ApiError.badRequest('semesterId and sectionId are required');
  }

  const advisorFaculty = await assertAdvisorSectionAccess(
    req,
    departmentId || (await getFacultyDepartmentContext(req)).departmentId.toString(),
    sectionId
  );

  const filter: Record<string, unknown> = {
    ...resolveInstitutionFilter(req),
    semesterId,
    sectionId,
    status: 'active',
    approvalStatus: { $in: ['DRAFT', 'REJECTED', 'CORRECTION_REQUIRED'] },
  };
  if (academicYearId) filter.academicYearId = academicYearId;

  const entries = await Timetable.find(filter);
  if (entries.length === 0) {
    throw ApiError.badRequest('No draft or rejected timetable entries found to submit for this class');
  }

  const now = new Date();
  await Timetable.updateMany(filter, {
    $set: {
      approvalStatus: 'PENDING_APPROVAL',
      submittedByUserId: req.user?.userId,
      submittedAt: now,
      rejectionReason: undefined,
      ...(advisorFaculty ? { classAdvisorId: advisorFaculty._id } : {}),
    },
    $push: {
      approvalHistory: {
        action: 'SUBMITTED_TO_HOD',
        actorUserId: req.user?.userId,
        actorName: req.user?.fullName,
        role: req.user?.role,
        remarks: 'Submitted timetable to HOD for verification and approval',
        timestamp: now,
      },
    },
  });

  const targetDeptId = entries[0].departmentId;
  const targetInstId = entries[0].institutionId;

  // Notify department HOD(s)
  const hods = await Faculty.find({
    institutionId: targetInstId,
    departmentId: targetDeptId,
    isHod: true,
    employmentStatus: 'active',
  })
    .select('userId')
    .lean();

  for (const hod of hods) {
    const notif = await Notification.create({
      institutionId: targetInstId,
      recipientUserId: hod.userId,
      category: 'ANNOUNCEMENT',
      title: 'Timetable Submitted for Approval',
      message: `${req.user?.fullName || 'Class Adviser'} submitted a weekly timetable for your verification.`,
      priority: 'HIGH',
      actionUrl: '/timetable',
    });
    emitToUser(hod.userId.toString(), 'notification:new', notif);
  }

  await AuditLog.create({
    institutionId: targetInstId,
    actorId: req.user?.userId,
    actorRole: req.user?.role,
    action: 'SUBMIT_TIMETABLE',
    resourceType: 'Timetable',
    resourceId: `${semesterId}:${sectionId}`,
    description: `Submitted ${entries.length} timetable entries for HOD approval`,
  });

  return sendSuccess(
    res,
    { submittedCount: entries.length, approvalStatus: 'PENDING_APPROVAL' },
    'Timetable submitted to HOD for approval'
  );
});

export const listTimetableApprovals = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> = {
    ...resolveInstitutionFilter(req),
    status: 'active',
  };

  if (isDepartmentScopedRole(req.user?.role)) {
    const { departmentId, allowedSectionIds } = await getFacultyDepartmentContext(req);
    filter.departmentId = departmentId;
    if (req.user?.role === 'CLASS_ADVISOR') {
      filter.sectionId = { $in: allowedSectionIds };
    }
  }
  if (req.query.approvalStatus) {
    filter.approvalStatus = req.query.approvalStatus;
  }

  const slots = await Timetable.find(filter)
    .populate('departmentId', 'name code')
    .populate('academicYearId', 'name')
    .populate('semesterId', 'name number')
    .populate('sectionId', 'name')
    .populate('subjectId', 'name code')
    .populate('facultyId', 'fullName employeeId')
    .populate('classroomId', 'name code')
    .populate('classAdvisorId', 'fullName employeeId')
    .populate('hodId', 'fullName')
    .sort({ dayOfWeek: 1, periodNumber: 1 })
    .lean();

  const groupsMap = new Map<string, any>();
  for (const slot of slots) {
    const deptId = (slot.departmentId as any)?._id?.toString() || String(slot.departmentId);
    const yearId = (slot.academicYearId as any)?._id?.toString() || String(slot.academicYearId);
    const semId = (slot.semesterId as any)?._id?.toString() || String(slot.semesterId);
    const secId = (slot.sectionId as any)?._id?.toString() || String(slot.sectionId);
    const key = `${yearId}::${deptId}::${semId}::${secId}`;

    if (!groupsMap.has(key)) {
      groupsMap.set(key, {
        key,
        academicYearId: slot.academicYearId,
        departmentId: slot.departmentId,
        semesterId: slot.semesterId,
        sectionId: slot.sectionId,
        approvalStatus: slot.approvalStatus || 'APPROVED',
        classAdvisor: slot.classAdvisorId || null,
        submittedAt: slot.submittedAt || null,
        hod: slot.hodId || null,
        approvedAt: slot.approvedAt || null,
        rejectionReason: slot.rejectionReason || null,
        approvalHistory: slot.approvalHistory || [],
        slots: [],
      });
    }
    const g = groupsMap.get(key);
    g.slots.push(slot);
    if (slot.approvalStatus === 'PENDING_APPROVAL') g.approvalStatus = 'PENDING_APPROVAL';
    if (slot.submittedAt && (!g.submittedAt || new Date(slot.submittedAt) > new Date(g.submittedAt))) {
      g.submittedAt = slot.submittedAt;
    }
    if (slot.rejectionReason) g.rejectionReason = slot.rejectionReason;
    if (slot.approvalHistory?.length) g.approvalHistory = slot.approvalHistory;
  }

  return sendSuccess(res, Array.from(groupsMap.values()), 'Timetable approvals retrieved');
});

export const reviewTimetable = asyncHandler(async (req: Request, res: Response) => {
  const { semesterId, sectionId, action, rejectionReason, remarks } = req.body;
  if (!semesterId || !sectionId) {
    throw ApiError.badRequest('semesterId and sectionId are required');
  }
  if (!['APPROVED', 'REJECTED', 'CORRECTION_REQUIRED'].includes(action)) {
    throw ApiError.badRequest('Action must be APPROVED, REJECTED, or CORRECTION_REQUIRED');
  }
  const reasonText = String(rejectionReason || remarks || '').trim();
  if ((action === 'REJECTED' || action === 'CORRECTION_REQUIRED') && !reasonText) {
    throw ApiError.badRequest('A reason or correction note is required when rejecting or requesting corrections');
  }

  const filter: Record<string, unknown> = {
    ...resolveInstitutionFilter(req),
    semesterId,
    sectionId,
    status: 'active',
  };

  if (req.user?.role === 'HOD') {
    const { departmentId } = await getFacultyDepartmentContext(req);
    const secDoc = await Section.findById(sectionId).select('departmentId').lean();
    if (secDoc && secDoc.departmentId.toString() !== departmentId.toString()) {
      throw ApiError.forbidden('HOD can only review timetables within their own department');
    }
    filter.departmentId = departmentId;
  }

  const entries = await Timetable.find(filter);
  if (entries.length === 0) {
    throw ApiError.notFound('No timetable entries found for this class in your authorized department');
  }

  const now = new Date();
  await Timetable.updateMany(filter, {
    $set: {
      approvalStatus: action,
      hodId: req.user?.userId,
      ...(action === 'APPROVED' ? { approvedAt: now, rejectionReason: undefined } : { rejectionReason: reasonText }),
    },
    $push: {
      approvalHistory: {
        action,
        actorUserId: req.user?.userId,
        actorName: req.user?.fullName,
        role: req.user?.role,
        remarks: action === 'APPROVED' ? 'Approved and published by HOD' : reasonText,
        timestamp: now,
      },
    },
  });

  const targetInstId = entries[0].institutionId;
  const submittedByIds = [...new Set(entries.map((e) => e.submittedByUserId?.toString()).filter(Boolean))] as string[];

  // Notify Class Adviser(s)
  for (const uid of submittedByIds) {
    const notif = await Notification.create({
      institutionId: targetInstId,
      recipientUserId: uid,
      category: 'ANNOUNCEMENT',
      title: `Timetable ${action.replace(/_/g, ' ')}`,
      message:
        action === 'APPROVED'
          ? 'Your submitted timetable has been approved and published by the HOD.'
          : `Your timetable requires attention (${action.replace(/_/g, ' ')}): ${reasonText}`,
      priority: 'HIGH',
      actionUrl: '/timetable',
    });
    emitToUser(uid, 'notification:new', notif);
  }

  // If approved, notify students in that section & assigned faculty
  if (action === 'APPROVED') {
    const [students, facultyDocs] = await Promise.all([
      Student.find({ institutionId: targetInstId, sectionId, accountStatus: 'active' })
        .select('userId')
        .lean(),
      Faculty.find({ _id: { $in: entries.map((e) => e.facultyId) } })
        .select('userId')
        .lean(),
    ]);
    const recipientIds = new Set<string>([
      ...students.map((s) => s.userId.toString()),
      ...facultyDocs.map((f) => f.userId.toString()),
    ]);
    for (const uid of recipientIds) {
      const notif = await Notification.create({
        institutionId: targetInstId,
        recipientUserId: uid,
        category: 'ANNOUNCEMENT',
        title: 'Weekly Timetable Published',
        message: 'Your class weekly timetable has been approved by the HOD and is now available.',
        priority: 'MEDIUM',
        actionUrl: '/timetable',
      });
      emitToUser(uid, 'notification:new', notif);
    }
  }

  await AuditLog.create({
    institutionId: targetInstId,
    actorId: req.user?.userId,
    actorRole: req.user?.role,
    action: `TIMETABLE_${action}`,
    resourceType: 'Timetable',
    resourceId: `${semesterId}:${sectionId}`,
    description: `HOD ${action.toLowerCase()} timetable for section ${sectionId}`,
  });

  return sendSuccess(
    res,
    { approvalStatus: action, updatedCount: entries.length },
    `Timetable ${action.toLowerCase().replace(/_/g, ' ')}`
  );
});

export const createTimetableException = asyncHandler(async (req: Request, res: Response) => {
  const institutionId = await resolveWriteInstitutionId(req);
  const exception = await TimetableException.create({
    ...req.body,
    institutionId,
    createdBy: req.user?.userId,
  });
  return sendSuccess(res, exception, 'Timetable exception recorded', 201);
});
