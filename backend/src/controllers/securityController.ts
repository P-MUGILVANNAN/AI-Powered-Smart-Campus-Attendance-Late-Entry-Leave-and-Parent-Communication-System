import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { asyncHandler } from '../utils/asyncHandler';
import { buildPagination, parsePaginationQuery, sendSuccess } from '../utils/ApiResponse';
import { ApiError } from '../utils/ApiError';
import { resolveInstitutionFilter, resolveWriteInstitutionId } from '../middleware/auth';
import { AuditLog, Security, User } from '../models';

export const listSecurity = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip, sortBy, sortOrder } = parsePaginationQuery(req.query);
  const filter: Record<string, unknown> = resolveInstitutionFilter(req);

  if (typeof req.query.search === 'string' && req.query.search.trim()) {
    const regex = new RegExp(req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [
      { fullName: regex },
      { securityId: regex },
      { email: regex },
      { campus: regex },
      { assignedLocation: regex },
    ];
  }

  const [securityStaff, total] = await Promise.all([
    Security.find(filter)
      .sort({ [sortBy]: sortOrder })
      .skip(skip)
      .limit(limit)
      .lean(),
    Security.countDocuments(filter),
  ]);

  return sendSuccess(res, securityStaff, 'Security staff retrieved', 200, buildPagination(page, limit, total));
});

export const getSecurityById = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> = {
    _id: req.params.id,
    ...resolveInstitutionFilter(req),
  };
  const sec = await Security.findOne(filter).lean();
  if (!sec) throw ApiError.notFound('Security staff member not found');
  return sendSuccess(res, sec, 'Security staff retrieved');
});

export const createSecurity = asyncHandler(async (req: Request, res: Response) => {
  const {
    securityId,
    loginId,
    fullName,
    email,
    mobileNumber,
    phone,
    campus,
    shift,
    assignedLocation,
    password,
    confirmPassword,
  } = req.body;

  const resolvedSecId = String(securityId || loginId || '').trim();
  const resolvedPhone = String(mobileNumber || phone || '').trim();
  const normalizedEmail = String(email || '').trim().toLowerCase();

  if (!resolvedSecId || !fullName || !normalizedEmail || !campus || !shift || !assignedLocation) {
    throw ApiError.badRequest(
      'Security ID, full name, email, campus, shift, and assigned location are required'
    );
  }
  if (!password || String(password).length < 8) {
    throw ApiError.badRequest('Password must be at least 8 characters');
  }
  if (confirmPassword !== undefined && password !== confirmPassword) {
    throw ApiError.badRequest('Passwords do not match');
  }

  const institutionId = await resolveWriteInstitutionId(req);

  const existingEmail = await User.findOne({ email: normalizedEmail }).lean();
  if (existingEmail) throw ApiError.conflict('An account with this email already exists');

  const existingSec = await Security.findOne({ institutionId, securityId: resolvedSecId }).lean();
  if (existingSec) throw ApiError.conflict('A security user with this Security ID already exists');

  const passwordHash = await bcrypt.hash(String(password), 10);
  const user = await User.create({
    institutionId,
    email: normalizedEmail,
    institutionalId: resolvedSecId,
    passwordHash,
    fullName: String(fullName).trim(),
    phone: resolvedPhone || undefined,
    role: 'SECURITY',
    mustChangePassword: false,
    status: 'active',
  });

  let security;
  try {
    security = await Security.create({
      institutionId,
      userId: user._id,
      securityId: resolvedSecId,
      fullName: String(fullName).trim(),
      email: normalizedEmail,
      mobileNumber: resolvedPhone || '0000000000',
      campus: String(campus).trim(),
      shift: String(shift).trim(),
      assignedLocation: String(assignedLocation).trim(),
    });
  } catch (err) {
    await User.findByIdAndDelete(user._id);
    throw err;
  }

  await AuditLog.create({
    institutionId,
    actorId: req.user?.userId,
    actorRole: req.user?.role,
    action: 'CREATE_SECURITY',
    resourceType: 'Security',
    resourceId: security._id.toString(),
    description: `Created security staff ${fullName} (${resolvedSecId})`,
    ipAddress: req.ip,
  });

  return sendSuccess(res, security, 'Security account created successfully', 201);
});

export const updateSecurity = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> = {
    _id: req.params.id,
    ...resolveInstitutionFilter(req),
  };
  const { fullName, email, mobileNumber, campus, shift, assignedLocation } = req.body;

  const sec = await Security.findOneAndUpdate(
    filter,
    {
      $set: {
        ...(fullName !== undefined ? { fullName: String(fullName).trim() } : {}),
        ...(email !== undefined ? { email: String(email).trim().toLowerCase() } : {}),
        ...(mobileNumber !== undefined ? { mobileNumber: String(mobileNumber).trim() } : {}),
        ...(campus !== undefined ? { campus: String(campus).trim() } : {}),
        ...(shift !== undefined ? { shift: String(shift).trim() } : {}),
        ...(assignedLocation !== undefined ? { assignedLocation: String(assignedLocation).trim() } : {}),
      },
    },
    { new: true, runValidators: true }
  );

  if (!sec) throw ApiError.notFound('Security staff member not found');

  await User.findByIdAndUpdate(sec.userId, {
    ...(fullName !== undefined ? { fullName: sec.fullName } : {}),
    ...(email !== undefined ? { email: sec.email } : {}),
    ...(mobileNumber !== undefined ? { phone: sec.mobileNumber } : {}),
  });

  return sendSuccess(res, sec, 'Security staff updated successfully');
});

export const resetSecurityPassword = asyncHandler(async (req: Request, res: Response) => {
  const { newPassword, confirmPassword } = req.body;
  if (!newPassword || String(newPassword).length < 8) {
    throw ApiError.badRequest('New password must be at least 8 characters');
  }
  if (confirmPassword !== undefined && newPassword !== confirmPassword) {
    throw ApiError.badRequest('Passwords do not match');
  }

  const filter: Record<string, unknown> = {
    _id: req.params.id,
    ...resolveInstitutionFilter(req),
  };
  const sec = await Security.findOne(filter);
  if (!sec) throw ApiError.notFound('Security staff member not found');

  const passwordHash = await bcrypt.hash(String(newPassword), 10);
  await User.findByIdAndUpdate(sec.userId, {
    $set: {
      passwordHash,
      mustChangePassword: false,
      failedLoginAttempts: 0,
      lockedUntil: undefined,
    },
  });

  return sendSuccess(res, null, 'Security password reset successfully');
});

export const deleteSecurity = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> = {
    _id: req.params.id,
    ...resolveInstitutionFilter(req),
  };
  const sec = await Security.findOne(filter);
  if (!sec) throw ApiError.notFound('Security staff member not found');

  await Promise.all([
    User.findByIdAndDelete(sec.userId),
    Security.findByIdAndDelete(sec._id),
  ]);

  await AuditLog.create({
    institutionId: sec.institutionId,
    actorId: req.user?.userId,
    actorRole: req.user?.role,
    action: 'DELETE_SECURITY',
    resourceType: 'Security',
    resourceId: sec._id.toString(),
    description: `Deleted security staff ${sec.fullName} (${sec.securityId})`,
    ipAddress: req.ip,
  });

  return sendSuccess(res, null, 'Security staff deleted successfully');
});
