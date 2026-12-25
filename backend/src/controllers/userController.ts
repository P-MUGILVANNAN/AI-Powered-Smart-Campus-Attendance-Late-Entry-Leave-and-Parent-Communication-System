import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { asyncHandler } from '../utils/asyncHandler';
import { buildPagination, parsePaginationQuery, sendSuccess } from '../utils/ApiResponse';
import { ApiError } from '../utils/ApiError';
import { resolveInstitutionFilter, resolveWriteInstitutionId } from '../middleware/auth';
import { AuditLog, Role, User } from '../models';

export const listUsers = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip, sortBy, sortOrder } = parsePaginationQuery(req.query);
  const filter: Record<string, unknown> = resolveInstitutionFilter(req);

  if (req.query.role) filter.role = req.query.role;
  if (req.query.status) filter.status = req.query.status;
  if (typeof req.query.search === 'string' && req.query.search.trim()) {
    const regex = new RegExp(req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ fullName: regex }, { email: regex }, { institutionalId: regex }];
  }

  const [users, total] = await Promise.all([
    User.find(filter)
      .populate('institutionId', 'name code')
      .sort({ [sortBy]: sortOrder })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  return sendSuccess(res, users, 'Users retrieved', 200, buildPagination(page, limit, total));
});

export const createUser = asyncHandler(async (req: Request, res: Response) => {
  const {
    email,
    institutionalId,
    password,
    fullName,
    phone,
    role,
    additionalRoles,
    institutionId,
    campusId,
  } = req.body;

  if (!password || password.length < 8) {
    throw ApiError.badRequest('Password must be at least 8 characters');
  }

  const targetInstitutionId =
    role === 'SUPER_ADMIN'
      ? institutionId
      : await resolveWriteInstitutionId(req);

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({
    institutionId: targetInstitutionId,
    campusId,
    email,
    institutionalId,
    passwordHash,
    fullName,
    phone,
    role,
    additionalRoles: additionalRoles || [],
    mustChangePassword: true,
    status: 'active',
  });

  await AuditLog.create({
    institutionId: targetInstitutionId,
    actorId: req.user?.userId,
    actorRole: req.user?.role,
    action: 'CREATE_USER',
    resourceType: 'User',
    resourceId: user._id.toString(),
    description: `Created user ${user.email} with role ${user.role}`,
    ipAddress: req.ip,
  });

  return sendSuccess(
    res,
    {
      id: user._id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      status: user.status,
    },
    'User created successfully',
    201
  );
});

export const updateUserStatus = asyncHandler(async (req: Request, res: Response) => {
  const { status } = req.body;
  if (!['active', 'inactive'].includes(status)) {
    throw ApiError.badRequest('Invalid status');
  }

  const filter: Record<string, unknown> = {
    _id: req.params.id,
    ...resolveInstitutionFilter(req),
  };

  const user = await User.findOneAndUpdate(
    filter,
    { $set: { status, failedLoginAttempts: 0, lockedUntil: undefined } },
    { new: true }
  ).lean();

  if (!user) throw ApiError.notFound('User not found');

  await AuditLog.create({
    institutionId: req.user?.institutionId,
    actorId: req.user?.userId,
    actorRole: req.user?.role,
    action: 'UPDATE_USER_STATUS',
    resourceType: 'User',
    resourceId: req.params.id,
    description: `Updated user status to ${status}`,
    ipAddress: req.ip,
  });

  return sendSuccess(res, user, 'User status updated');
});

export const getUserById = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> = {
    _id: req.params.id,
    ...resolveInstitutionFilter(req),
  };
  const user = await User.findOne(filter).populate('institutionId', 'name code').lean();
  if (!user) throw ApiError.notFound('User not found');
  return sendSuccess(res, user, 'User retrieved');
});

export const updateUser = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> = {
    _id: req.params.id,
    ...resolveInstitutionFilter(req),
  };
  const { fullName, email, phone, institutionalId, role, status } = req.body;

  if (role === 'SUPER_ADMIN' && req.user?.role !== 'SUPER_ADMIN') {
    throw ApiError.forbidden('Only Super Admin can assign Super Admin role');
  }

  const user = await User.findOneAndUpdate(
    filter,
    {
      $set: {
        ...(fullName !== undefined ? { fullName } : {}),
        ...(email !== undefined ? { email: String(email).toLowerCase() } : {}),
        ...(phone !== undefined ? { phone } : {}),
        ...(institutionalId !== undefined ? { institutionalId } : {}),
        ...(role !== undefined ? { role } : {}),
        ...(status !== undefined ? { status } : {}),
      },
    },
    { new: true, runValidators: true }
  ).lean();

  if (!user) throw ApiError.notFound('User not found');

  await AuditLog.create({
    institutionId: req.user?.institutionId,
    actorId: req.user?.userId,
    actorRole: req.user?.role,
    action: 'UPDATE_USER',
    resourceType: 'User',
    resourceId: req.params.id,
    description: `Updated user ${user.email}`,
    ipAddress: req.ip,
  });

  return sendSuccess(res, user, 'User updated successfully');
});

export const deleteUser = asyncHandler(async (req: Request, res: Response) => {
  if (req.user?.userId === req.params.id) {
    throw ApiError.badRequest('You cannot delete your own account');
  }

  const filter: Record<string, unknown> = {
    _id: req.params.id,
    ...resolveInstitutionFilter(req),
  };

  const user = await User.findOne(filter);
  if (!user) throw ApiError.notFound('User not found');

  if (user.role === 'SUPER_ADMIN' && req.user?.role !== 'SUPER_ADMIN') {
    throw ApiError.forbidden('Cannot delete Super Admin account');
  }

  await User.findByIdAndDelete(user._id);

  await AuditLog.create({
    institutionId: req.user?.institutionId,
    actorId: req.user?.userId,
    actorRole: req.user?.role,
    action: 'DELETE_USER',
    resourceType: 'User',
    resourceId: req.params.id,
    description: `Deleted user ${user.email} (${user.role})`,
    ipAddress: req.ip,
  });

  return sendSuccess(res, null, 'User deleted successfully');
});

export const listRoles = asyncHandler(async (_req: Request, res: Response) => {
  const roles = await Role.find().sort({ name: 1 }).lean();
  return sendSuccess(res, roles, 'Roles retrieved');
});

export const updateRolePermissions = asyncHandler(async (req: Request, res: Response) => {
  const { permissions } = req.body;
  if (!Array.isArray(permissions)) {
    throw ApiError.badRequest('permissions must be an array');
  }

  const role = await Role.findByIdAndUpdate(
    req.params.id,
    { $set: { permissions } },
    { new: true }
  ).lean();

  if (!role) throw ApiError.notFound('Role not found');
  return sendSuccess(res, role, 'Role permissions updated');
});
