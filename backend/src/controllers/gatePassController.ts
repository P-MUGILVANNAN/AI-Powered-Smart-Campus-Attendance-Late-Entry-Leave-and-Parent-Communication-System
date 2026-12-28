import { Request, Response } from 'express';
import crypto from 'crypto';
import QRCode from 'qrcode';
import { asyncHandler } from '../utils/asyncHandler';
import { buildPagination, parsePaginationQuery, sendSuccess } from '../utils/ApiResponse';
import { ApiError } from '../utils/ApiError';
import { resolveInstitutionFilter } from '../middleware/auth';
import { getParentLinkedStudentIds } from '../utils/parentAccess';
import { getFacultyDepartmentContext, isDepartmentScopedRole } from '../utils/departmentAccess';
import {
  EarlyExit,
  GateEntry,
  GatePass,
  Notification,
  ParentStudentLink,
  Student,
} from '../models';
import { emitToUser } from '../sockets/socketManager';

export const listGatePasses = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip } = parsePaginationQuery(req.query);
  const filter: Record<string, unknown> = resolveInstitutionFilter(req);

  if (req.query.status) filter.status = req.query.status;
  if (req.query.dateString) filter.dateString = req.query.dateString;

  if (req.user?.role === 'STUDENT') {
    const stu = await Student.findOne({ userId: req.user.userId });
    if (stu) filter.studentId = stu._id;
  } else if (req.user?.role === 'PARENT') {
    const { linkedStudentIds } = await getParentLinkedStudentIds(
      req.user.userId,
      req.query.studentId as string | undefined
    );
    filter.studentId = req.query.studentId ? req.query.studentId : { $in: linkedStudentIds };
  } else if (req.user?.role === 'SECURITY') {
    const allowedStatuses = ['APPROVED', 'USED', 'CLOSED'];
    if (req.query.status && allowedStatuses.includes(String(req.query.status))) {
      filter.status = req.query.status;
    } else {
      filter.status = { $in: allowedStatuses };
    }
  } else if (isDepartmentScopedRole(req.user?.role)) {
    const { departmentId, allowedSectionIds } = await getFacultyDepartmentContext(req);
    filter.departmentId = departmentId;
    if (req.user?.role === 'FACULTY' || req.user?.role === 'CLASS_ADVISOR') {
      filter.sectionId = { $in: allowedSectionIds };
    }
  }

  const [items, total] = await Promise.all([
    GatePass.find(filter)
      .populate('studentId', 'fullName registerNumber')
      .populate('departmentId', 'name code')
      .populate('sectionId', 'name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    GatePass.countDocuments(filter),
  ]);

  return sendSuccess(res, items, 'Gate passes retrieved', 200, buildPagination(page, limit, total));
});

export const requestGatePass = asyncHandler(async (req: Request, res: Response) => {
  const { date, requestedExitTime, expectedReturnTime, reason } = req.body;
  const student = await Student.findOne({ userId: req.user?.userId });
  if (!student) throw ApiError.forbidden('Student profile required');

  const passDate = date ? new Date(date) : new Date();
  const dateString = passDate.toISOString().split('T')[0];
  const passCode = `GP-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const qrToken = crypto.randomBytes(20).toString('hex');
  const expiresAt = new Date(`${dateString}T23:59:59.999Z`);

  const gatePass = await GatePass.create({
    institutionId: student.institutionId,
    studentId: student._id,
    departmentId: student.departmentId,
    sectionId: student.sectionId,
    date: passDate,
    dateString,
    requestedExitTime,
    expectedReturnTime,
    reason,
    status: 'PENDING_ADVISOR',
    passCode,
    qrToken,
    expiresAt,
  });

  return sendSuccess(res, gatePass, 'Early exit gate pass requested', 201);
});

export const reviewGatePass = asyncHandler(async (req: Request, res: Response) => {
  const { action, rejectionReason } = req.body;
  if (!['APPROVED', 'REJECTED'].includes(action)) {
    throw ApiError.badRequest('Action must be APPROVED or REJECTED');
  }

  const gatePass = await GatePass.findOne({
    _id: req.params.id,
    ...resolveInstitutionFilter(req),
  });
  if (!gatePass) throw ApiError.notFound('Gate pass not found');

  if (isDepartmentScopedRole(req.user?.role)) {
    const { departmentId, allowedSectionIds } = await getFacultyDepartmentContext(req);
    if (gatePass.departmentId.toString() !== departmentId.toString()) {
      throw ApiError.forbidden('Access denied. You can only review gate passes in your assigned department.');
    }
    if (
      (req.user?.role === 'FACULTY' || req.user?.role === 'CLASS_ADVISOR') &&
      !allowedSectionIds.includes(gatePass.sectionId.toString())
    ) {
      throw ApiError.forbidden('Access denied. You can only review gate passes in your assigned classes.');
    }
  }

  gatePass.status = action;
  gatePass.approvedByUserId = req.user?.userId as unknown as typeof gatePass.approvedByUserId;
  gatePass.approvedAt = new Date();
  if (action === 'REJECTED') gatePass.rejectionReason = rejectionReason;
  await gatePass.save();

  const qrDataUrl =
    action === 'APPROVED'
      ? await QRCode.toDataURL(
          JSON.stringify({ type: 'GATE_PASS', passCode: gatePass.passCode, qrToken: gatePass.qrToken })
        )
      : null;

  return sendSuccess(res, { gatePass, qrDataUrl }, `Gate pass ${action.toLowerCase()}`);
});

export const verifyAndUseGatePass = asyncHandler(async (req: Request, res: Response) => {
  const { passCode, qrToken } = req.body;
  const query: Record<string, unknown> = { ...resolveInstitutionFilter(req) };
  if (qrToken) query.qrToken = qrToken;
  else if (passCode) query.passCode = passCode;
  else throw ApiError.badRequest('passCode or qrToken is required');

  const existing = await GatePass.findOne(query);
  if (!existing) throw ApiError.notFound('Gate pass not found');

  if (existing.status === 'USED' || existing.status === 'CLOSED') {
    throw ApiError.badRequest('Gate pass has already been used and cannot be reused');
  }
  if (existing.status !== 'APPROVED') {
    throw ApiError.badRequest(`Gate pass is not approved (status: ${existing.status})`);
  }
  if (existing.expiresAt < new Date()) {
    await GatePass.updateOne({ _id: existing._id, status: 'APPROVED' }, { $set: { status: 'EXPIRED' } });
    throw ApiError.badRequest('Gate pass has expired');
  }

  const now = new Date();
  // Atomic check-and-set to prevent concurrent double-consumption
  const gatePass = await GatePass.findOneAndUpdate(
    { _id: existing._id, status: 'APPROVED', expiresAt: { $gt: now } },
    {
      $set: {
        status: 'USED',
        actualExitTime: now,
        verifiedBySecurityId: req.user?.userId,
      },
    },
    { new: true }
  ).populate('studentId', 'fullName registerNumber');

  if (!gatePass) {
    throw ApiError.badRequest('Gate pass has already been consumed or expired');
  }

  const stu = gatePass.studentId as unknown as {
    _id: string;
    fullName: string;
    registerNumber: string;
  };

  await GateEntry.create({
    institutionId: gatePass.institutionId,
    studentId: stu._id,
    registerNumber: stu.registerNumber,
    entryType: 'EXIT',
    timestamp: now,
    dateString: gatePass.dateString,
    isLate: false,
    lateMinutes: 0,
    gatePassId: gatePass._id,
    recordedByUserId: req.user?.userId,
    verificationMethod: qrToken ? 'QR_SCAN' : 'MANUAL',
    remarks: `Early exit via gate pass ${gatePass.passCode}`,
  });

  const earlyExit = await EarlyExit.create({
    institutionId: gatePass.institutionId,
    studentId: stu._id,
    departmentId: gatePass.departmentId,
    sectionId: gatePass.sectionId,
    gatePassId: gatePass._id,
    date: now,
    dateString: gatePass.dateString,
    exitTime: now,
    reason: gatePass.reason,
    recordedByUserId: req.user?.userId,
    parentNotified: true,
  });

  // Notify Parent
  const links = await ParentStudentLink.find({ studentId: stu._id, receiveAlerts: true })
    .populate('parentId', 'userId')
    .lean();
  for (const link of links) {
    const pUid = (link.parentId as { userId?: { toString(): string } })?.userId;
    if (!pUid) continue;
    const notif = await Notification.create({
      institutionId: gatePass.institutionId,
      recipientUserId: pUid,
      studentId: stu._id,
      category: 'EARLY_EXIT',
      title: `Early Exit Alert: ${stu.fullName}`,
      message: `${stu.fullName} exited campus using approved gate pass ${gatePass.passCode}. Reason: ${gatePass.reason}.`,
      priority: 'HIGH',
      actionUrl: '/parent/dashboard',
    });
    emitToUser(pUid.toString(), 'notification:new', notif);
  }

  return sendSuccess(res, { gatePass, earlyExit }, 'Gate pass verified and early exit recorded');
});

export const recordReturnEntry = asyncHandler(async (req: Request, res: Response) => {
  const gatePass = await GatePass.findOne({
    _id: req.params.id,
    ...resolveInstitutionFilter(req),
  }).populate('studentId', 'fullName registerNumber');

  if (!gatePass) throw ApiError.notFound('Gate pass not found');
  if (gatePass.status !== 'USED') {
    throw ApiError.badRequest('Only an active USED gate pass can be closed on return');
  }

  const now = new Date();
  gatePass.status = 'CLOSED';
  gatePass.actualReturnTime = now;
  await gatePass.save();

  await EarlyExit.updateOne(
    { gatePassId: gatePass._id },
    { $set: { returnTime: now } }
  );

  const stu = gatePass.studentId as unknown as {
    _id: string;
    fullName: string;
    registerNumber: string;
  };

  await GateEntry.create({
    institutionId: gatePass.institutionId,
    studentId: stu._id,
    registerNumber: stu.registerNumber,
    entryType: 'ENTRY',
    timestamp: now,
    dateString: now.toISOString().split('T')[0],
    isLate: false,
    lateMinutes: 0,
    gatePassId: gatePass._id,
    recordedByUserId: req.user?.userId,
    verificationMethod: 'MANUAL',
    remarks: `Returned to campus (Gate pass ${gatePass.passCode})`,
  });

  const links = await ParentStudentLink.find({ studentId: stu._id, receiveAlerts: true })
    .populate('parentId', 'userId')
    .lean();
  for (const link of links) {
    const pUid = (link.parentId as { userId?: { toString(): string } })?.userId;
    if (!pUid) continue;
    const notif = await Notification.create({
      institutionId: gatePass.institutionId,
      recipientUserId: pUid,
      studentId: stu._id,
      category: 'CAMPUS_RETURN',
      title: `Campus Return Alert: ${stu.fullName}`,
      message: `${stu.fullName} returned to campus at ${now.toLocaleTimeString()} (Gate pass ${gatePass.passCode}).`,
      priority: 'MEDIUM',
      actionUrl: '/parent/dashboard',
    });
    emitToUser(pUid.toString(), 'notification:new', notif);
  }

  return sendSuccess(res, gatePass, 'Student return recorded and gate pass closed');
});

export const listEarlyExits = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip } = parsePaginationQuery(req.query);
  const filter: Record<string, unknown> = resolveInstitutionFilter(req);
  if (req.query.dateString) filter.dateString = req.query.dateString;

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
    filter.departmentId = departmentId;
    if (req.user?.role === 'FACULTY' || req.user?.role === 'CLASS_ADVISOR') {
      filter.sectionId = { $in: allowedSectionIds };
    }
  }

  const [items, total] = await Promise.all([
    EarlyExit.find(filter)
      .populate('studentId', 'fullName registerNumber')
      .populate('departmentId', 'name code')
      .sort({ exitTime: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    EarlyExit.countDocuments(filter),
  ]);

  return sendSuccess(res, items, 'Early exits retrieved', 200, buildPagination(page, limit, total));
});
