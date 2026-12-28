import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { buildPagination, parsePaginationQuery, sendSuccess } from '../utils/ApiResponse';
import { ApiError } from '../utils/ApiError';
import { resolveInstitutionFilter } from '../middleware/auth';
import { getParentLinkedStudentIds } from '../utils/parentAccess';
import { getFacultyDepartmentContext, isDepartmentScopedRole } from '../utils/departmentAccess';
import {
  ClassAdvisorAssignment,
  Department,
  Faculty,
  LeaveApplication,
  LeaveApproval,
  LeavePolicy,
  LeaveType,
  Notification,
  Parent,
  ParentStudentLink,
  Student,
} from '../models';
import { emitToUser } from '../sockets/socketManager';

export const listLeaveTypes = asyncHandler(async (req: Request, res: Response) => {
  const filter = { ...resolveInstitutionFilter(req), status: 'active' };
  const types = await LeaveType.find(filter).sort({ name: 1 }).lean();
  return sendSuccess(res, types, 'Leave types retrieved');
});

export const createLeaveType = asyncHandler(async (req: Request, res: Response) => {
  const institutionId = req.user?.institutionId || req.body.institutionId;
  const lt = await LeaveType.create({ ...req.body, institutionId });
  return sendSuccess(res, lt, 'Leave type created', 201);
});

export const listLeaves = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip } = parsePaginationQuery(req.query);
  const filter: Record<string, unknown> = resolveInstitutionFilter(req);

  if (req.query.status) filter.status = req.query.status;
  if (req.query.departmentId) filter.departmentId = req.query.departmentId;
  if (req.query.studentId) filter.studentId = req.query.studentId;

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
    if (req.user?.role === 'CLASS_ADVISOR' || req.user?.role === 'FACULTY') {
      if (!req.query.sectionId) {
        filter.sectionId = { $in: allowedSectionIds };
      } else if (!allowedSectionIds.includes(String(req.query.sectionId))) {
        throw ApiError.forbidden('You are not assigned to this section');
      }
    }
  }

  const [items, total] = await Promise.all([
    LeaveApplication.find(filter)
      .populate('studentId', 'fullName registerNumber')
      .populate('departmentId', 'name code')
      .populate('sectionId', 'name')
      .populate('leaveTypeId', 'name code')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    LeaveApplication.countDocuments(filter),
  ]);

  return sendSuccess(
    res,
    items,
    'Leave applications retrieved',
    200,
    buildPagination(page, limit, total)
  );
});

export const applyLeave = asyncHandler(async (req: Request, res: Response) => {
  const {
    leaveTypeId,
    fromDate,
    toDate,
    durationType,
    applicablePeriods,
    reason,
    emergencyContact,
    isDraft,
  } = req.body;

  const student = await Student.findOne({ userId: req.user?.userId });
  if (!student) throw ApiError.forbidden('Only enrolled students can apply for leave');

  const start = new Date(fromDate);
  const end = new Date(toDate);
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || end < start) {
    throw ApiError.badRequest('Invalid leave date range');
  }

  // Prevent overlapping leave applications
  const overlap = await LeaveApplication.findOne({
    studentId: student._id,
    status: { $nin: ['REJECTED', 'CANCELLED', 'WITHDRAWN'] },
    fromDate: { $lte: end },
    toDate: { $gte: start },
  });
  if (overlap) {
    throw ApiError.conflict('You already have an active or pending leave for these dates');
  }

  const leaveType = await LeaveType.findById(leaveTypeId);
  if (!leaveType) throw ApiError.notFound('Leave type not found');

  const policy = await LeavePolicy.findOne({ institutionId: student.institutionId }).lean();
  const diffDays = Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  const totalDays = durationType && durationType !== 'FULL_DAY' ? 0.5 : diffDays;

  const requiresParent =
    (policy?.requireParentConfirmation ?? true) && leaveType.requiresParentConfirmation;
  const requiresHod = totalDays >= (policy?.hodEscalationDaysThreshold ?? 2);

  let initialStatus:
    | 'DRAFT'
    | 'PENDING_PARENT'
    | 'PENDING_ADVISOR' = 'PENDING_ADVISOR';
  if (isDraft) initialStatus = 'DRAFT';
  else if (requiresParent) initialStatus = 'PENDING_PARENT';

  const leave = await LeaveApplication.create({
    institutionId: student.institutionId,
    studentId: student._id,
    departmentId: student.departmentId,
    semesterId: student.semesterId,
    sectionId: student.sectionId,
    leaveTypeId: leaveType._id,
    leaveTypeName: leaveType.name,
    fromDate: start,
    toDate: end,
    durationType: durationType || 'FULL_DAY',
    applicablePeriods: applicablePeriods || [],
    totalDays,
    reason,
    supportingDocumentUrl: req.file ? `/uploads/${req.file.filename}` : undefined,
    emergencyContact,
    parentConfirmationRequired: requiresParent,
    parentConfirmed: !requiresParent,
    requiresHodApproval: requiresHod,
    status: initialStatus,
  });

  if (!isDraft && requiresParent) {
    const links = await ParentStudentLink.find({ studentId: student._id })
      .populate('parentId', 'userId')
      .lean();
    for (const link of links) {
      const pUid = (link.parentId as { userId?: { toString(): string } })?.userId;
      if (!pUid) continue;
      const notif = await Notification.create({
        institutionId: student.institutionId,
        recipientUserId: pUid,
        studentId: student._id,
        category: 'LEAVE',
        title: `Leave Confirmation Required: ${student.fullName}`,
        message: `${student.fullName} applied for ${leaveType.name} (${totalDays} day(s)). Please confirm or review.`,
        priority: 'HIGH',
        requiresAcknowledgement: true,
        actionUrl: '/parent/leaves',
      });
      emitToUser(pUid.toString(), 'notification:new', notif);
    }
  }

  return sendSuccess(res, leave, 'Leave application submitted', 201);
});

export const parentConfirmLeave = asyncHandler(async (req: Request, res: Response) => {
  const { action, remarks } = req.body; // CONFIRM or REJECT
  const leave = await LeaveApplication.findById(req.params.id);
  if (!leave) throw ApiError.notFound('Leave application not found');

  const parent = await Parent.findOne({ userId: req.user?.userId });
  if (!parent) throw ApiError.forbidden('Parent profile not found');

  const link = await ParentStudentLink.findOne({
    parentId: parent._id,
    studentId: leave.studentId,
  });
  if (!link) throw ApiError.forbidden('Not authorized for this student');

  if (leave.status !== 'PENDING_PARENT') {
    throw ApiError.badRequest('Leave is not awaiting parent confirmation');
  }

  if (action === 'REJECT') {
    leave.status = 'REJECTED';
    leave.rejectionReason = remarks || 'Declined by parent';
    leave.decidedAt = new Date();
    leave.decidedByUserId = req.user?.userId as unknown as typeof leave.decidedByUserId;
    await leave.save();

    await LeaveApproval.create({
      institutionId: leave.institutionId,
      leaveApplicationId: leave._id,
      stage: 'PARENT',
      reviewerUserId: req.user?.userId,
      action: 'REJECTED',
      remarks,
    });
  } else {
    leave.parentConfirmed = true;
    leave.parentConfirmedAt = new Date();
    leave.parentConfirmedByUserId = req.user?.userId as unknown as typeof leave.parentConfirmedByUserId;
    leave.status = 'PENDING_ADVISOR';
    await leave.save();

    await LeaveApproval.create({
      institutionId: leave.institutionId,
      leaveApplicationId: leave._id,
      stage: 'PARENT',
      reviewerUserId: req.user?.userId,
      action: 'CONFIRMED',
      remarks,
    });
  }

  return sendSuccess(res, leave, 'Parent confirmation recorded');
});

export const reviewLeave = asyncHandler(async (req: Request, res: Response) => {
  const { action, remarks } = req.body; // APPROVED | REJECTED | REQUESTED_INFO
  if (!['APPROVED', 'REJECTED', 'REQUESTED_INFO'].includes(action)) {
    throw ApiError.badRequest('Invalid review action');
  }

  if (action === 'REJECTED' && (!remarks || !remarks.trim())) {
    throw ApiError.badRequest('Rejection reason is mandatory');
  }

  const leave = await LeaveApplication.findOne({
    _id: req.params.id,
    ...resolveInstitutionFilter(req),
  });
  if (!leave) throw ApiError.notFound('Leave application not found');

  if (isDepartmentScopedRole(req.user?.role)) {
    const { departmentId, allowedSectionIds } = await getFacultyDepartmentContext(req);
    if (leave.departmentId.toString() !== departmentId.toString()) {
      throw ApiError.forbidden('Access denied. You can only review leave requests in your assigned department.');
    }
    if (
      (req.user?.role === 'FACULTY' || req.user?.role === 'CLASS_ADVISOR') &&
      !allowedSectionIds.includes(leave.sectionId.toString())
    ) {
      throw ApiError.forbidden('Access denied. You can only review leave requests in your assigned classes.');
    }
  }

  const role = req.user?.role;
  const stage: 'CLASS_ADVISOR' | 'HOD' | 'ADMIN' =
    role === 'HOD' ? 'HOD' : role === 'COLLEGE_ADMIN' || role === 'SUPER_ADMIN' ? 'ADMIN' : 'CLASS_ADVISOR';

  if (action === 'REJECTED') {
    leave.status = 'REJECTED';
    leave.rejectionReason = remarks;
    leave.decidedAt = new Date();
    leave.decidedByUserId = req.user?.userId as unknown as typeof leave.decidedByUserId;
  } else if (action === 'REQUESTED_INFO') {
    leave.additionalInfoRequested = remarks;
  } else {
    // APPROVED
    if (leave.status === 'PENDING_ADVISOR' && leave.requiresHodApproval && stage === 'CLASS_ADVISOR') {
      leave.status = 'PENDING_HOD';
      await LeaveApproval.create({
        institutionId: leave.institutionId,
        leaveApplicationId: leave._id,
        stage,
        reviewerUserId: req.user?.userId,
        action: 'ESCALATED',
        remarks: remarks || 'Recommended by Class Advisor, escalated to HOD',
      });

      const dept = await Department.findById(leave.departmentId);
      if (dept?.hodUserId) {
        const notif = await Notification.create({
          institutionId: leave.institutionId,
          recipientUserId: dept.hodUserId,
          studentId: leave.studentId,
          category: 'LEAVE',
          title: 'Escalated Leave Approval Required',
          message: `A ${leave.totalDays}-day ${leave.leaveTypeName} request requires HOD approval.`,
          priority: 'HIGH',
          actionUrl: '/leaves',
        });
        emitToUser(dept.hodUserId.toString(), 'notification:new', notif);
      }

      await leave.save();
      return sendSuccess(res, leave, 'Leave approved by advisor and escalated to HOD');
    }

    leave.status = 'APPROVED';
    leave.decidedAt = new Date();
    leave.decidedByUserId = req.user?.userId as unknown as typeof leave.decidedByUserId;
  }

  await leave.save();
  await LeaveApproval.create({
    institutionId: leave.institutionId,
    leaveApplicationId: leave._id,
    stage,
    reviewerUserId: req.user?.userId,
    action,
    remarks,
  });

  // Notify Student
  const student = await Student.findById(leave.studentId);
  if (student) {
    const notif = await Notification.create({
      institutionId: leave.institutionId,
      recipientUserId: student.userId,
      studentId: student._id,
      category: 'LEAVE',
      title: `Leave Application ${leave.status}`,
      message: `Your ${leave.leaveTypeName} request (${leave.totalDays} day(s)) is now ${leave.status}.`,
      priority: 'MEDIUM',
      actionUrl: '/student/leaves',
    });
    emitToUser(student.userId.toString(), 'notification:new', notif);
  }

  return sendSuccess(res, leave, `Leave ${action.toLowerCase()}`);
});

export const withdrawLeave = asyncHandler(async (req: Request, res: Response) => {
  const student = await Student.findOne({ userId: req.user?.userId });
  if (!student) throw ApiError.forbidden('Student profile required');

  const leave = await LeaveApplication.findOne({
    _id: req.params.id,
    studentId: student._id,
  });
  if (!leave) throw ApiError.notFound('Leave application not found');
  if (['APPROVED', 'REJECTED', 'WITHDRAWN'].includes(leave.status)) {
    throw ApiError.badRequest('Cannot withdraw a finalized leave application');
  }

  leave.status = 'WITHDRAWN';
  await leave.save();
  return sendSuccess(res, leave, 'Leave application withdrawn');
});

export const getLeaveTimeline = asyncHandler(async (req: Request, res: Response) => {
  const approvals = await LeaveApproval.find({ leaveApplicationId: req.params.id })
    .populate('reviewerUserId', 'fullName role')
    .sort({ actionAt: 1 })
    .lean();
  return sendSuccess(res, approvals, 'Leave approval timeline retrieved');
});
