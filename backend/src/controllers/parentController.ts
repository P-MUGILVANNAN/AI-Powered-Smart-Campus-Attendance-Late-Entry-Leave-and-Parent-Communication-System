import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { asyncHandler } from '../utils/asyncHandler';
import { buildPagination, parsePaginationQuery, sendSuccess } from '../utils/ApiResponse';
import { ApiError } from '../utils/ApiError';
import { resolveInstitutionFilter, resolveWriteInstitutionId } from '../middleware/auth';
import { getFacultyDepartmentContext, isDepartmentScopedRole } from '../utils/departmentAccess';
import { Parent, ParentStudentLink, Student, User } from '../models';
import { env } from '../config/env';

export const listParents = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip, sortBy, sortOrder } = parsePaginationQuery(req.query);
  const filter: Record<string, unknown> = resolveInstitutionFilter(req);

  if (isDepartmentScopedRole(req.user?.role)) {
    const { departmentId, allowedSectionIds } = await getFacultyDepartmentContext(req);
    const stuFilter: Record<string, unknown> = { departmentId };
    if (req.user?.role === 'FACULTY' || req.user?.role === 'CLASS_ADVISOR') {
      stuFilter.sectionId = { $in: allowedSectionIds };
    }
    const scopedStudentIds = await Student.find(stuFilter).distinct('_id');
    const scopedParentIds = await ParentStudentLink.find({
      studentId: { $in: scopedStudentIds },
    }).distinct('parentId');
    filter._id = { $in: scopedParentIds };
  }

  if (typeof req.query.search === 'string' && req.query.search.trim()) {
    const regex = new RegExp(req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ fullName: regex }, { email: regex }, { mobileNumber: regex }];
  }

  const [parents, total] = await Promise.all([
    Parent.find(filter).sort({ [sortBy]: sortOrder }).skip(skip).limit(limit).lean(),
    Parent.countDocuments(filter),
  ]);

  return sendSuccess(res, parents, 'Parents retrieved', 200, buildPagination(page, limit, total));
});

export const createParent = asyncHandler(async (req: Request, res: Response) => {
  const { fullName, email, mobileNumber, occupation, address, preferredChannel, password, studentId, relationship } =
    req.body;

  if (req.user?.role === 'HOD' && studentId) {
    const { departmentId: hodDeptId } = await getFacultyDepartmentContext(req);
    const stu = await Student.findById(studentId).select('departmentId').lean();
    if (!stu || stu.departmentId.toString() !== hodDeptId.toString()) {
      throw ApiError.forbidden('HOD can only link parents to students in their own department');
    }
  }

  const institutionId = await resolveWriteInstitutionId(req, { studentId });

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) throw ApiError.conflict('User with this email already exists');

  const passwordHash = await bcrypt.hash(password || env.DEMO_PASSWORD, 10);
  const user = await User.create({
    institutionId,
    email: email.toLowerCase(),
    passwordHash,
    fullName,
    phone: mobileNumber,
    role: 'PARENT',
    mustChangePassword: true,
    status: 'active',
  });

  const parent = await Parent.create({
    institutionId,
    userId: user._id,
    fullName,
    email: email.toLowerCase(),
    mobileNumber,
    occupation,
    address,
    preferredChannel: preferredChannel || 'in_app',
  });

  if (studentId) {
    await ParentStudentLink.create({
      institutionId,
      parentId: parent._id,
      studentId,
      relationship: relationship || 'Guardian',
      isPrimary: true,
    });
  }

  return sendSuccess(res, parent, 'Parent account created', 201);
});

export const getParentById = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> = {
    _id: req.params.id,
    ...resolveInstitutionFilter(req),
  };
  const parent = await Parent.findOne(filter).lean();
  if (!parent) throw ApiError.notFound('Parent not found');

  const links = await ParentStudentLink.find({ parentId: parent._id })
    .populate('studentId', 'fullName registerNumber departmentId sectionId')
    .lean();

  if (isDepartmentScopedRole(req.user?.role)) {
    const { departmentId, allowedSectionIds } = await getFacultyDepartmentContext(req);
    const authorizedLinks = links.filter((l) => {
      const stu = l.studentId as unknown as { departmentId?: { toString(): string }; sectionId?: { toString(): string } };
      if (!stu?.departmentId || stu.departmentId.toString() !== departmentId.toString()) return false;
      if (req.user?.role === 'FACULTY' || req.user?.role === 'CLASS_ADVISOR') {
        return Boolean(stu.sectionId && allowedSectionIds.includes(stu.sectionId.toString()));
      }
      return true;
    });
    if (authorizedLinks.length === 0) {
      throw ApiError.forbidden('Access denied. This parent is not linked to any student in your authorized scope.');
    }
    return sendSuccess(res, { parent, children: authorizedLinks }, 'Parent details retrieved');
  }

  return sendSuccess(res, { parent, children: links }, 'Parent details retrieved');
});

export const updateParent = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> = {
    _id: req.params.id,
    ...resolveInstitutionFilter(req),
  };
  const { fullName, email, mobileNumber, occupation, address, preferredChannel, status } = req.body;
  const parent = await Parent.findOneAndUpdate(
    filter,
    {
      $set: {
        ...(fullName !== undefined ? { fullName } : {}),
        ...(email !== undefined ? { email: String(email).toLowerCase() } : {}),
        ...(mobileNumber !== undefined ? { mobileNumber } : {}),
        ...(occupation !== undefined ? { occupation } : {}),
        ...(address !== undefined ? { address } : {}),
        ...(preferredChannel !== undefined ? { preferredChannel } : {}),
        ...(status !== undefined ? { status } : {}),
      },
    },
    { new: true, runValidators: true }
  );
  if (!parent) throw ApiError.notFound('Parent not found');

  await User.findByIdAndUpdate(parent.userId, {
    ...(fullName ? { fullName } : {}),
    ...(mobileNumber ? { phone: mobileNumber } : {}),
    ...(status ? { status: status === 'active' ? 'active' : 'inactive' } : {}),
  });

  return sendSuccess(res, parent, 'Parent updated successfully');
});

export const deleteParent = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> = {
    _id: req.params.id,
    ...resolveInstitutionFilter(req),
  };
  const parent = await Parent.findOne(filter);
  if (!parent) throw ApiError.notFound('Parent not found');

  await Promise.all([
    ParentStudentLink.deleteMany({ parentId: parent._id }),
    User.findByIdAndDelete(parent.userId),
    Parent.findByIdAndDelete(parent._id),
  ]);

  return sendSuccess(res, null, 'Parent deleted successfully');
});

export const linkStudent = asyncHandler(async (req: Request, res: Response) => {
  const institutionId = req.user?.institutionId || req.body.institutionId;
  const { parentId, studentId, relationship, isPrimary } = req.body;

  const [parent, student] = await Promise.all([
    Parent.findById(parentId),
    Student.findById(studentId),
  ]);
  if (!parent || !student) throw ApiError.notFound('Parent or student not found');

  if (req.user?.role === 'HOD') {
    const { departmentId: hodDeptId } = await getFacultyDepartmentContext(req);
    if (student.departmentId.toString() !== hodDeptId.toString()) {
      throw ApiError.forbidden('HOD can only link parents to students in their own department');
    }
  }

  const link = await ParentStudentLink.findOneAndUpdate(
    { parentId, studentId },
    {
      $set: {
        institutionId: institutionId || student.institutionId,
        relationship: relationship || 'Guardian',
        isPrimary: isPrimary ?? true,
      },
    },
    { upsert: true, new: true }
  );

  return sendSuccess(res, link, 'Parent linked to student', 201);
});

export const getMyChildren = asyncHandler(async (req: Request, res: Response) => {
  const parent = await Parent.findOne({ userId: req.user?.userId }).lean();
  if (!parent) throw ApiError.notFound('Parent profile not found');

  const links = await ParentStudentLink.find({ parentId: parent._id })
    .populate({
      path: 'studentId',
      populate: [
        { path: 'departmentId', select: 'name code' },
        { path: 'programmeId', select: 'name code' },
        { path: 'semesterId', select: 'name number' },
        { path: 'sectionId', select: 'name' },
      ],
    })
    .lean();

  return sendSuccess(res, links, 'Linked children retrieved');
});

export const resetParentPassword = asyncHandler(async (req: Request, res: Response) => {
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
  const parent = await Parent.findOne(filter);
  if (!parent) throw ApiError.notFound('Parent not found');

  const passwordHash = await bcrypt.hash(String(newPassword), 10);
  await User.findByIdAndUpdate(parent.userId, {
    $set: {
      passwordHash,
      mustChangePassword: false,
      failedLoginAttempts: 0,
      lockedUntil: undefined,
    },
  });

  return sendSuccess(res, null, 'Parent password reset successfully');
});
