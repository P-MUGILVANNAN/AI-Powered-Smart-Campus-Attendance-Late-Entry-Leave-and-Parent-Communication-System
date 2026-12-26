import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { buildPagination, parsePaginationQuery, sendSuccess } from '../utils/ApiResponse';
import { ApiError } from '../utils/ApiError';
import { resolveInstitutionFilter, resolveWriteInstitutionId } from '../middleware/auth';
import { getParentLinkedStudentIds } from '../utils/parentAccess';
import { assertStudentInDepartmentScope, getFacultyDepartmentContext, isDepartmentScopedRole } from '../utils/departmentAccess';
import {
  Announcement,
  AttendancePolicy,
  AuditLog,
  ContactEnquiry,
  Conversation,
  CounsellingRecord,
  Faculty,
  FollowUp,
  LateEntryPolicy,
  LeavePolicy,
  Message,
  Notification,
  NotificationDelivery,
  NotificationTemplate,
  Student,
  SystemSetting,
} from '../models';
import { emitToInstitution, emitToUser } from '../sockets/socketManager';

// NOTIFICATIONS
export const listNotifications = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip } = parsePaginationQuery(req.query);
  const filter: Record<string, unknown> = { recipientUserId: req.user?.userId };
  if (req.query.isRead !== undefined) filter.isRead = req.query.isRead === 'true';
  if (req.query.category) filter.category = req.query.category;
  if (req.user?.role === 'PARENT' && typeof req.query.studentId === 'string' && req.query.studentId) {
    await getParentLinkedStudentIds(req.user.userId, req.query.studentId);
    filter.studentId = req.query.studentId;
  } else if (isDepartmentScopedRole(req.user?.role) && typeof req.query.studentId === 'string' && req.query.studentId) {
    const stu = await Student.findById(req.query.studentId);
    if (!stu) throw ApiError.notFound('Student not found');
    await assertStudentInDepartmentScope(req, stu);
    filter.studentId = req.query.studentId;
  }

  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ recipientUserId: req.user?.userId, isRead: false }),
  ]);

  return sendSuccess(
    res,
    { items, unreadCount },
    'Notifications retrieved',
    200,
    buildPagination(page, limit, total)
  );
});

export const markNotificationRead = asyncHandler(async (req: Request, res: Response) => {
  const notif = await Notification.findOneAndUpdate(
    { _id: req.params.id, recipientUserId: req.user?.userId },
    { $set: { isRead: true, readAt: new Date() } },
    { new: true }
  );
  if (!notif) throw ApiError.notFound('Notification not found');
  return sendSuccess(res, notif, 'Notification marked as read');
});

export const markAllNotificationsRead = asyncHandler(async (req: Request, res: Response) => {
  await Notification.updateMany(
    { recipientUserId: req.user?.userId, isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  );
  return sendSuccess(res, null, 'All notifications marked as read');
});

export const acknowledgeNotification = asyncHandler(async (req: Request, res: Response) => {
  const notif = await Notification.findOneAndUpdate(
    { _id: req.params.id, recipientUserId: req.user?.userId },
    { $set: { isAcknowledged: true, acknowledgedAt: new Date(), isRead: true, readAt: new Date() } },
    { new: true }
  );
  if (!notif) throw ApiError.notFound('Notification not found');
  return sendSuccess(res, notif, 'Notification acknowledged');
});

export const listDeliveries = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip } = parsePaginationQuery(req.query);
  const filter: Record<string, unknown> = resolveInstitutionFilter(req);
  if (req.query.channel) filter.channel = req.query.channel;
  if (req.query.status) filter.status = req.query.status;

  const [items, total] = await Promise.all([
    NotificationDelivery.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    NotificationDelivery.countDocuments(filter),
  ]);

  return sendSuccess(
    res,
    items,
    'Notification deliveries retrieved',
    200,
    buildPagination(page, limit, total)
  );
});

// TEMPLATES
export const listTemplates = asyncHandler(async (req: Request, res: Response) => {
  const filter = resolveInstitutionFilter(req);
  const templates = await NotificationTemplate.find(filter).sort({ name: 1 }).lean();
  return sendSuccess(res, templates, 'Notification templates retrieved');
});

export const upsertTemplate = asyncHandler(async (req: Request, res: Response) => {
  const institutionId = req.user?.institutionId || req.body.institutionId;
  const tpl = await NotificationTemplate.findOneAndUpdate(
    { institutionId, key: req.body.key },
    { $set: { ...req.body, institutionId } },
    { upsert: true, new: true }
  );
  return sendSuccess(res, tpl, 'Notification template saved', 201);
});

// ANNOUNCEMENTS
export const listAnnouncements = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip } = parsePaginationQuery(req.query);
  const filter: Record<string, unknown> = {
    ...resolveInstitutionFilter(req),
    status: 'published',
  };
  if (req.query.departmentId) filter.departmentId = req.query.departmentId;

  const [items, total] = await Promise.all([
    Announcement.find(filter)
      .populate('publishedByUserId', 'fullName role')
      .populate('departmentId', 'name code')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Announcement.countDocuments(filter),
  ]);

  return sendSuccess(res, items, 'Announcements retrieved', 200, buildPagination(page, limit, total));
});

export const createAnnouncement = asyncHandler(async (req: Request, res: Response) => {
  const institutionId = await resolveWriteInstitutionId(req, {
    departmentId: typeof req.body.departmentId === 'string' && req.body.departmentId ? req.body.departmentId : undefined,
  });

  const ann = await Announcement.create({
    title: req.body.title,
    content: req.body.content,
    priority: req.body.priority || 'NORMAL',
    audienceRoles: req.body.audienceRoles || [],
    departmentId: req.body.departmentId || undefined,
    sectionId: req.body.sectionId || undefined,
    requiresAcknowledgement: Boolean(req.body.requiresAcknowledgement),
    institutionId,
    publishedByUserId: req.user?.userId,
    status: 'published',
  });

  emitToInstitution(institutionId.toString(), 'announcement:new', ann);
  return sendSuccess(res, ann, 'Announcement published', 201);
});

export const updateAnnouncement = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> = {
    _id: req.params.id,
    ...resolveInstitutionFilter(req),
  };
  const ann = await Announcement.findOneAndUpdate(
    filter,
    {
      $set: {
        ...(req.body.title !== undefined ? { title: req.body.title } : {}),
        ...(req.body.content !== undefined ? { content: req.body.content } : {}),
        ...(req.body.priority !== undefined ? { priority: req.body.priority } : {}),
        ...(req.body.status !== undefined ? { status: req.body.status } : {}),
      },
    },
    { new: true, runValidators: true }
  );
  if (!ann) throw ApiError.notFound('Announcement not found');
  return sendSuccess(res, ann, 'Announcement updated');
});

export const deleteAnnouncement = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> = {
    _id: req.params.id,
    ...resolveInstitutionFilter(req),
  };
  const ann = await Announcement.findOneAndDelete(filter);
  if (!ann) throw ApiError.notFound('Announcement not found');
  return sendSuccess(res, null, 'Announcement deleted');
});

// CONVERSATIONS & MESSAGES
export const listConversations = asyncHandler(async (req: Request, res: Response) => {
  const filter = {
    ...resolveInstitutionFilter(req),
    participantUserIds: req.user?.userId,
  };
  const conversations = await Conversation.find(filter)
    .populate('participantUserIds', 'fullName email role avatarUrl')
    .populate('studentId', 'fullName registerNumber')
    .sort({ lastMessageAt: -1, updatedAt: -1 })
    .lean();

  return sendSuccess(res, conversations, 'Conversations retrieved');
});

export const createOrGetConversation = asyncHandler(async (req: Request, res: Response) => {
  const institutionId = req.user?.institutionId || req.body.institutionId;
  const { participantUserId, studentId, subject } = req.body;
  if (!participantUserId) throw ApiError.badRequest('participantUserId is required');

  const participants = [req.user?.userId, participantUserId].sort();
  let conv = await Conversation.findOne({
    institutionId,
    participantUserIds: { $all: participants, $size: 2 },
    ...(studentId ? { studentId } : {}),
  });

  if (!conv) {
    conv = await Conversation.create({
      institutionId,
      participantUserIds: participants,
      studentId,
      subject,
      createdByUserId: req.user?.userId,
      lastMessageAt: new Date(),
    });
  }

  return sendSuccess(res, conv, 'Conversation ready', 201);
});

export const listMessages = asyncHandler(async (req: Request, res: Response) => {
  const conv = await Conversation.findOne({
    _id: req.params.conversationId,
    participantUserIds: req.user?.userId,
  });
  if (!conv) throw ApiError.forbidden('You do not have access to this conversation');

  const messages = await Message.find({ conversationId: conv._id })
    .populate('senderUserId', 'fullName role avatarUrl')
    .sort({ createdAt: 1 })
    .lean();

  await Message.updateMany(
    { conversationId: conv._id, readByUserIds: { $ne: req.user?.userId } },
    { $addToSet: { readByUserIds: req.user?.userId } }
  );

  return sendSuccess(res, messages, 'Messages retrieved');
});

export const sendMessage = asyncHandler(async (req: Request, res: Response) => {
  const { conversationId, content, requiresAcknowledgement } = req.body;
  const conv = await Conversation.findOne({
    _id: conversationId,
    participantUserIds: req.user?.userId,
  });
  if (!conv) throw ApiError.forbidden('You do not have access to this conversation');

  const msg = await Message.create({
    institutionId: conv.institutionId,
    conversationId: conv._id,
    senderUserId: req.user?.userId,
    content,
    readByUserIds: [req.user?.userId],
    requiresAcknowledgement: Boolean(requiresAcknowledgement),
  });

  conv.lastMessageText = content.slice(0, 120);
  conv.lastMessageAt = new Date();
  await conv.save();

  for (const uid of conv.participantUserIds) {
    if (uid.toString() !== req.user?.userId) {
      emitToUser(uid.toString(), 'message:new', msg);
    }
  }

  return sendSuccess(res, msg, 'Message sent', 201);
});

// COUNSELLING
export const listCounselling = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip } = parsePaginationQuery(req.query);
  const filter: Record<string, unknown> = resolveInstitutionFilter(req);
  if (req.query.status) filter.status = req.query.status;
  if (req.query.studentId) filter.studentId = req.query.studentId;

  if (isDepartmentScopedRole(req.user?.role)) {
    const { departmentId, allowedSectionIds } = await getFacultyDepartmentContext(req);
    filter.departmentId = departmentId;
    if (req.user?.role === 'FACULTY' || req.user?.role === 'CLASS_ADVISOR') {
      const sectionStudentIds = await Student.find({
        departmentId,
        sectionId: { $in: allowedSectionIds },
      }).distinct('_id');
      filter.studentId = { $in: sectionStudentIds };
    }
  }

  const [items, total] = await Promise.all([
    CounsellingRecord.find(filter)
      .populate('studentId', 'fullName registerNumber')
      .populate('departmentId', 'name code')
      .populate('advisorUserId', 'fullName')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    CounsellingRecord.countDocuments(filter),
  ]);

  return sendSuccess(
    res,
    items,
    'Counselling records retrieved',
    200,
    buildPagination(page, limit, total)
  );
});

export const createCounselling = asyncHandler(async (req: Request, res: Response) => {
  const institutionId = await resolveWriteInstitutionId(req, {
    departmentId: req.body.departmentId,
    studentId: req.body.studentId,
  });

  let departmentId = req.body.departmentId;
  if (req.body.studentId) {
    const stu = await Student.findById(req.body.studentId);
    if (!stu) throw ApiError.notFound('Student not found');
    await assertStudentInDepartmentScope(req, stu);
    if (!departmentId) departmentId = stu.departmentId;
  } else if (isDepartmentScopedRole(req.user?.role)) {
    const ctx = await getFacultyDepartmentContext(req);
    departmentId = ctx.departmentId;
  }

  const record = await CounsellingRecord.create({
    ...req.body,
    departmentId,
    institutionId,
    advisorUserId: req.user?.userId,
  });
  return sendSuccess(res, record, 'Counselling record created', 201);
});

export const updateCounselling = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> = {
    _id: req.params.id,
    ...resolveInstitutionFilter(req),
  };
  const existing = await CounsellingRecord.findOne(filter);
  if (!existing) throw ApiError.notFound('Counselling record not found');
  if (isDepartmentScopedRole(req.user?.role)) {
    const stu = await Student.findById(existing.studentId);
    if (stu) await assertStudentInDepartmentScope(req, stu);
  }
  const record = await CounsellingRecord.findOneAndUpdate(
    filter,
    {
      $set: {
        ...(req.body.concernCategory !== undefined ? { concernCategory: req.body.concernCategory } : {}),
        ...(req.body.discussionSummary !== undefined ? { discussionSummary: req.body.discussionSummary } : {}),
        ...(req.body.actionPlan !== undefined ? { actionPlan: req.body.actionPlan } : {}),
        ...(req.body.followUpDate !== undefined ? { followUpDate: req.body.followUpDate || undefined } : {}),
        ...(req.body.parentCommunicationNotes !== undefined ? { parentCommunicationNotes: req.body.parentCommunicationNotes } : {}),
        ...(req.body.status !== undefined ? { status: req.body.status } : {}),
        ...(req.body.status === 'RESOLVED' ? { resolvedAt: new Date() } : {}),
      },
    },
    { new: true, runValidators: true }
  );
  if (!record) throw ApiError.notFound('Counselling record not found');
  return sendSuccess(res, record, 'Counselling record updated');
});

export const deleteCounselling = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> = {
    _id: req.params.id,
    ...resolveInstitutionFilter(req),
  };
  const existingDel = await CounsellingRecord.findOne(filter);
  if (!existingDel) throw ApiError.notFound('Counselling record not found');
  if (isDepartmentScopedRole(req.user?.role)) {
    const stu = await Student.findById(existingDel.studentId);
    if (stu) await assertStudentInDepartmentScope(req, stu);
  }
  const record = await CounsellingRecord.findOneAndDelete(filter);
  if (!record) throw ApiError.notFound('Counselling record not found');
  await FollowUp.deleteMany({ counsellingRecordId: record._id });
  return sendSuccess(res, null, 'Counselling record deleted');
});

export const addFollowUp = asyncHandler(async (req: Request, res: Response) => {
  const record = await CounsellingRecord.findOne({
    _id: req.params.id,
    ...resolveInstitutionFilter(req),
  });
  if (!record) throw ApiError.notFound('Counselling record not found');

  const followUp = await FollowUp.create({
    institutionId: record.institutionId,
    counsellingRecordId: record._id,
    recordedByUserId: req.user?.userId,
    notes: req.body.notes,
    outcome: req.body.outcome,
    nextFollowUpDate: req.body.nextFollowUpDate,
    parentContacted: Boolean(req.body.parentContacted),
  });

  if (req.body.status) {
    record.status = req.body.status;
    if (req.body.status === 'RESOLVED') record.resolvedAt = new Date();
    await record.save();
  }

  return sendSuccess(res, followUp, 'Follow-up recorded', 201);
});

export const getCounsellingFollowUps = asyncHandler(async (req: Request, res: Response) => {
  const followUps = await FollowUp.find({ counsellingRecordId: req.params.id })
    .populate('recordedByUserId', 'fullName role')
    .sort({ createdAt: -1 })
    .lean();
  return sendSuccess(res, followUps, 'Follow-ups retrieved');
});

// CONTACT ENQUIRIES
export const submitEnquiry = asyncHandler(async (req: Request, res: Response) => {
  const enquiry = await ContactEnquiry.create(req.body);
  return sendSuccess(res, enquiry, 'Thank you for contacting CampusSync AI. We will respond shortly.', 201);
});

export const listEnquiries = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip } = parsePaginationQuery(req.query);
  const filter: Record<string, unknown> = {};
  if (req.query.status) filter.status = req.query.status;

  const [items, total] = await Promise.all([
    ContactEnquiry.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    ContactEnquiry.countDocuments(filter),
  ]);

  return sendSuccess(res, items, 'Enquiries retrieved', 200, buildPagination(page, limit, total));
});

export const updateEnquiryStatus = asyncHandler(async (req: Request, res: Response) => {
  const enq = await ContactEnquiry.findByIdAndUpdate(
    req.params.id,
    { $set: { status: req.body.status, adminNotes: req.body.adminNotes } },
    { new: true }
  );
  if (!enq) throw ApiError.notFound('Enquiry not found');
  return sendSuccess(res, enq, 'Enquiry updated');
});

// SYSTEM SETTINGS
export const DEFAULT_SYSTEM_SETTINGS: Record<string, Record<string, unknown>> = {
  general: {
    institutionName: 'CampusSync University',
    institutionLogo: '',
    academicYear: '2025-2026',
    timezone: 'Asia/Kolkata',
    dateTimeFormat: 'DD/MM/YYYY hh:mm A',
  },
  attendance: {
    minimumAttendancePercentage: 75,
    attendanceMarkingDeadlineMinutes: 15,
    allowFacultyDraftSave: true,
    requireAdminApproval: true,
    preventDuplicateAttendance: true,
    lateCountsAsPresent: true,
  },
  late_entry: {
    collegeReportingTime: '09:00',
    gracePeriodMinutes: 10,
    lateEntryThresholdMonthly: 3,
    requireApprovalForLateEntry: false,
    advisorReviewThresholdMonthly: 5,
  },
  leave: {
    maxLeaveDurationDays: 30,
    requireParentConfirmation: true,
    hodEscalationDaysThreshold: 2,
    requireSupportingDocument: true,
    requireDocumentForMedicalDays: 2,
  },
  notification: {
    attendanceAlerts: true,
    lateEntryAlerts: true,
    leaveNotifications: true,
    parentNotifications: true,
  },
  ai: {
    attendanceRiskThreshold: 75,
    enablePredictions: true,
    minimumPeriodsForPrediction: 5,
    enableRecommendations: true,
  },
  security: {
    sessionTimeoutMinutes: 15,
    minPasswordLength: 8,
    requireUppercaseAndNumber: true,
    enforceRoleBasedPermissions: true,
    maxFailedLoginAttempts: 5,
    lockoutDurationMinutes: 15,
  },
};

function sanitizeSettingsPayload(raw: Record<string, unknown>): Record<string, unknown> {
  const copy = { ...raw };
  delete copy.smtpPass;
  delete copy.smsApiKey;
  delete copy.whatsappAccessToken;
  delete copy.password;
  delete copy.secret;
  return copy;
}

async function syncPolicyFromSettings(
  institutionId: string | undefined,
  category: string,
  settings: Record<string, unknown>
): Promise<void> {
  if (!institutionId) return;
  if (category === 'attendance') {
    await AttendancePolicy.findOneAndUpdate(
      { institutionId },
      {
        $set: {
          ...(settings.minimumAttendancePercentage !== undefined
            ? { minimumAttendancePercentage: Number(settings.minimumAttendancePercentage) }
            : {}),
          ...(settings.attendanceMarkingDeadlineMinutes !== undefined
            ? { attendanceWindowMinutes: Number(settings.attendanceMarkingDeadlineMinutes) }
            : {}),
          ...(settings.lateCountsAsPresent !== undefined
            ? { lateCountsAsPresent: Boolean(settings.lateCountsAsPresent) }
            : {}),
        },
      },
      { upsert: true }
    );
  } else if (category === 'late_entry') {
    await LateEntryPolicy.findOneAndUpdate(
      { institutionId },
      {
        $set: {
          ...(settings.collegeReportingTime !== undefined
            ? { collegeStartTime: String(settings.collegeReportingTime) }
            : {}),
          ...(settings.gracePeriodMinutes !== undefined
            ? { gracePeriodMinutes: Number(settings.gracePeriodMinutes) }
            : {}),
          ...(settings.lateEntryThresholdMonthly !== undefined
            ? { warningThresholdMonthly: Number(settings.lateEntryThresholdMonthly) }
            : {}),
          ...(settings.advisorReviewThresholdMonthly !== undefined
            ? { advisorReviewThresholdMonthly: Number(settings.advisorReviewThresholdMonthly) }
            : {}),
        },
      },
      { upsert: true }
    );
  } else if (category === 'leave') {
    await LeavePolicy.findOneAndUpdate(
      { institutionId },
      {
        $set: {
          ...(settings.maxLeaveDurationDays !== undefined
            ? { maxLeaveDurationDays: Number(settings.maxLeaveDurationDays) }
            : {}),
          ...(settings.requireParentConfirmation !== undefined
            ? { requireParentConfirmation: Boolean(settings.requireParentConfirmation) }
            : {}),
          ...(settings.hodEscalationDaysThreshold !== undefined
            ? { hodEscalationDaysThreshold: Number(settings.hodEscalationDaysThreshold) }
            : {}),
          ...(settings.requireDocumentForMedicalDays !== undefined
            ? { requireDocumentForMedicalDays: Number(settings.requireDocumentForMedicalDays) }
            : {}),
        },
      },
      { upsert: true }
    );
  }
}

export const getSettings = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> =
    req.user?.role === 'SUPER_ADMIN' && !req.query.institutionId
      ? {}
      : resolveInstitutionFilter(req);

  const category = typeof req.query.category === 'string' ? req.query.category : undefined;
  if (category) {
    if (!DEFAULT_SYSTEM_SETTINGS[category]) {
      throw ApiError.badRequest('Invalid settings category');
    }
    filter.category = category;
  }

  const settings = await SystemSetting.find(filter).lean();

  if (category && settings.length === 0) {
    return sendSuccess(
      res,
      [
        {
          category,
          scope: req.user?.institutionId ? 'institution' : 'global',
          settings: { ...DEFAULT_SYSTEM_SETTINGS[category] },
        },
      ],
      'Default settings retrieved'
    );
  }

  // Merge defaults and strip sensitive secret fields before returning
  const sanitized = settings.map((s) => {
    const defaults = DEFAULT_SYSTEM_SETTINGS[s.category] || {};
    return {
      ...s,
      settings: sanitizeSettingsPayload({ ...defaults, ...(s.settings || {}) }),
    };
  });

  return sendSuccess(res, sanitized, 'Settings retrieved');
});

export const upsertSetting = asyncHandler(async (req: Request, res: Response) => {
  const { category, settings } = req.body;
  if (!category || !DEFAULT_SYSTEM_SETTINGS[category]) {
    throw ApiError.badRequest('Valid settings category is required');
  }
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
    throw ApiError.badRequest('Settings payload must be an object');
  }

  const institutionId =
    req.user?.role === 'SUPER_ADMIN'
      ? (req.body.institutionId as string | undefined) || req.user?.institutionId
      : await resolveWriteInstitutionId(req);
  const scope = institutionId ? 'institution' : 'global';

  const merged = sanitizeSettingsPayload({
    ...DEFAULT_SYSTEM_SETTINGS[category],
    ...settings,
  });

  const updated = await SystemSetting.findOneAndUpdate(
    { institutionId: institutionId || null, scope, category },
    { $set: { settings: merged, updatedBy: req.user?.userId } },
    { upsert: true, new: true }
  ).lean();

  await syncPolicyFromSettings(institutionId, category, merged);

  await AuditLog.create({
    institutionId: institutionId || undefined,
    actorId: req.user?.userId,
    actorRole: req.user?.role,
    action: 'UPDATE_SETTINGS',
    resourceType: 'SystemSetting',
    resourceId: updated._id.toString(),
    description: `Updated ${category} system settings`,
    ipAddress: req.ip,
  });

  return sendSuccess(res, updated, 'Settings saved successfully');
});

export const resetSetting = asyncHandler(async (req: Request, res: Response) => {
  const { category } = req.body;
  if (!category || !DEFAULT_SYSTEM_SETTINGS[category]) {
    throw ApiError.badRequest('Valid settings category is required');
  }

  const institutionId =
    req.user?.role === 'SUPER_ADMIN'
      ? (req.body.institutionId as string | undefined) || req.user?.institutionId
      : await resolveWriteInstitutionId(req);
  const scope = institutionId ? 'institution' : 'global';

  const defaults = { ...DEFAULT_SYSTEM_SETTINGS[category] };
  const updated = await SystemSetting.findOneAndUpdate(
    { institutionId: institutionId || null, scope, category },
    { $set: { settings: defaults, updatedBy: req.user?.userId } },
    { upsert: true, new: true }
  ).lean();

  await syncPolicyFromSettings(institutionId, category, defaults);

  await AuditLog.create({
    institutionId: institutionId || undefined,
    actorId: req.user?.userId,
    actorRole: req.user?.role,
    action: 'RESET_SETTINGS',
    resourceType: 'SystemSetting',
    resourceId: updated._id.toString(),
    description: `Reset ${category} system settings to defaults`,
    ipAddress: req.ip,
  });

  return sendSuccess(res, updated, 'Settings reset to defaults');
});

// AUDIT LOGS
export const listAuditLogs = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip } = parsePaginationQuery(req.query);
  const filter: Record<string, unknown> = resolveInstitutionFilter(req);
  if (req.query.action) filter.action = req.query.action;
  if (req.query.resourceType) filter.resourceType = req.query.resourceType;

  const [items, total] = await Promise.all([
    AuditLog.find(filter)
      .populate('actorId', 'fullName email role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    AuditLog.countDocuments(filter),
  ]);

  return sendSuccess(res, items, 'Audit logs retrieved', 200, buildPagination(page, limit, total));
});
