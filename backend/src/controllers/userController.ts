import { Request, Response } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { asyncHandler } from '../utils/asyncHandler';
import { buildPagination, parsePaginationQuery, sendSuccess } from '../utils/ApiResponse';
import { ApiError } from '../utils/ApiError';
import { resolveInstitutionFilter, resolveWriteInstitutionId } from '../middleware/auth';
import { getFacultyDepartmentContext } from '../utils/departmentAccess';
import {
  AuditLog,
  Faculty,
  Parent,
  ParentStudentLink,
  Role,
  Security,
  Student,
  StudentEnrollment,
  User,
} from '../models';

export const listUsers = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip, sortBy, sortOrder } = parsePaginationQuery(req.query);
  const filter: Record<string, unknown> = resolveInstitutionFilter(req);

  if (req.query.role) filter.role = req.query.role;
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
    loginId,
    password,
    confirmPassword,
    fullName,
    phone,
    mobileNumber,
    role,
    additionalRoles,
    campusId,
    // Student fields
    registerNumber,
    departmentId,
    programmeId,
    academicYearId,
    batchId,
    semesterId,
    sectionId,
    // Faculty fields
    employeeId,
    designation,
    subject,
    isClassAdvisor,
    isHod,
    // Security fields
    securityId,
    campus,
    shift,
    assignedLocation,
    // Parent fields
    parentName,
    relationship,
    studentId,
    parentMobileNumber,
  } = req.body;

  const resolvedFullName = String(fullName || parentName || '').trim();
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const resolvedPhone = String(phone || mobileNumber || parentMobileNumber || '').trim();
  const resolvedLoginId = String(loginId || institutionalId || registerNumber || employeeId || securityId || '').trim();

  if (!resolvedFullName || resolvedFullName.length < 2) {
    throw ApiError.badRequest('Full name must be at least 2 characters');
  }
  if (!normalizedEmail) {
    throw ApiError.badRequest('Email address is required');
  }
  if (!role) {
    throw ApiError.badRequest('Role is required');
  }
  if (!password || String(password).length < 8) {
    throw ApiError.badRequest('Password must be at least 8 characters');
  }
  if (confirmPassword !== undefined && password !== confirmPassword) {
    throw ApiError.badRequest('Password and confirm password do not match');
  }

  // Only authorized Super Admin can create Admin accounts (SUPER_ADMIN or COLLEGE_ADMIN)
  if ((role === 'SUPER_ADMIN' || role === 'COLLEGE_ADMIN') && req.user?.role !== 'SUPER_ADMIN') {
    throw ApiError.forbidden('Only authorized Super Admin can create Admin accounts');
  }

  let effectiveDepartmentId = departmentId;
  if (req.user?.role === 'HOD') {
    if (role !== 'STUDENT' && role !== 'PARENT') {
      throw ApiError.forbidden('HOD can only create Student and Parent accounts');
    }
    const { departmentId: hodDeptId } = await getFacultyDepartmentContext(req);
    if (role === 'STUDENT') {
      if (departmentId && departmentId.toString() !== hodDeptId.toString()) {
        throw ApiError.forbidden('HOD can only add students in their own department');
      }
      effectiveDepartmentId = hodDeptId.toString();
    } else if (role === 'PARENT' && studentId) {
      const stu = await Student.findById(studentId).select('departmentId').lean();
      if (!stu || stu.departmentId.toString() !== hodDeptId.toString()) {
        throw ApiError.forbidden('HOD can only link parents to students in their own department');
      }
    }
  }

  const targetInstitutionId = await resolveWriteInstitutionId(req, {
    departmentId: effectiveDepartmentId,
    studentId,
  });

  // Prevent duplicate email
  const existingEmail = await User.findOne({ email: normalizedEmail }).lean();
  if (existingEmail) {
    throw ApiError.conflict('An account with this email address already exists');
  }

  // Prevent duplicate Login ID (institutionalId)
  if (resolvedLoginId) {
    const existingLoginId = await User.findOne({
      institutionId: targetInstitutionId,
      institutionalId: resolvedLoginId,
    }).lean();
    if (existingLoginId) {
      throw ApiError.conflict('An account with this Login ID already exists');
    }
  }

  // Role-specific duplicate & required field validation before creating User
  if (role === 'STUDENT') {
    const regNo = String(registerNumber || resolvedLoginId).trim();
    if (!regNo) throw ApiError.badRequest('Register number is required for students');
    if (!departmentId || !programmeId || !academicYearId || !semesterId || !sectionId) {
      throw ApiError.badRequest(
        'Department, Programme, Academic Year, Semester, and Section are required for students'
      );
    }
    const existingReg = await Student.findOne({
      institutionId: targetInstitutionId,
      registerNumber: regNo,
    }).lean();
    if (existingReg) {
      throw ApiError.conflict('A student with this register number already exists');
    }
  } else if (role === 'FACULTY' || role === 'CLASS_ADVISOR' || role === 'HOD') {
    const empId = String(employeeId || resolvedLoginId).trim();
    if (!empId) throw ApiError.badRequest('Employee ID is required for faculty');
    if (!departmentId) throw ApiError.badRequest('Department is required for faculty');
    const existingEmp = await Faculty.findOne({
      institutionId: targetInstitutionId,
      employeeId: empId,
    }).lean();
    if (existingEmp) {
      throw ApiError.conflict('A faculty member with this Employee ID already exists');
    }
  } else if (role === 'SECURITY') {
    const secId = String(securityId || resolvedLoginId).trim();
    if (!secId) throw ApiError.badRequest('Security ID is required for security personnel');
    if (!campus || !shift || !assignedLocation) {
      throw ApiError.badRequest('Campus, Shift, and Assigned Location are required for security personnel');
    }
    const existingSec = await Security.findOne({
      institutionId: targetInstitutionId,
      securityId: secId,
    }).lean();
    if (existingSec) {
      throw ApiError.conflict('A security user with this Security ID already exists');
    }
  } else if (role === 'PARENT') {
    if (!resolvedPhone) {
      throw ApiError.badRequest('Mobile number is required for parents');
    }
  }

  const passwordHash = await bcrypt.hash(String(password), 10);
  const user = await User.create({
    institutionId: targetInstitutionId,
    campusId: campusId || undefined,
    email: normalizedEmail,
    institutionalId: resolvedLoginId || undefined,
    passwordHash,
    fullName: resolvedFullName,
    phone: resolvedPhone || undefined,
    role,
    additionalRoles: additionalRoles || [],
    mustChangePassword: false,
    status: 'active',
  });

  let profile: unknown = null;
  try {
    if (role === 'STUDENT') {
      const regNo = String(registerNumber || resolvedLoginId).trim();
      const qrIdToken = `CSAI-STU-${crypto.randomBytes(8).toString('hex').toUpperCase()}`;
      const student = await Student.create({
        institutionId: targetInstitutionId,
        campusId: campusId || undefined,
        userId: user._id,
        studentIdCode: regNo,
        registerNumber: regNo,
        rollNumber: regNo,
        admissionNumber: regNo,
        fullName: resolvedFullName,
        email: normalizedEmail,
        mobileNumber: resolvedPhone || '0000000000',
        departmentId,
        programmeId,
        academicYearId,
        batchId: batchId || undefined,
        semesterId,
        currentSemesterNumber: 1,
        sectionId,
        qrIdToken,
        accountStatus: 'active',
      });
      await StudentEnrollment.create({
        institutionId: targetInstitutionId,
        studentId: student._id,
        departmentId,
        programmeId,
        academicYearId,
        batchId: batchId || undefined,
        semesterId,
        sectionId,
        rollNumber: regNo,
        status: 'active',
      });
      profile = student;
    } else if (role === 'FACULTY' || role === 'CLASS_ADVISOR' || role === 'HOD') {
      const empId = String(employeeId || resolvedLoginId).trim();
      const faculty = await Faculty.create({
        institutionId: targetInstitutionId,
        campusId: campusId || undefined,
        userId: user._id,
        employeeId: empId,
        fullName: resolvedFullName,
        email: normalizedEmail,
        phone: resolvedPhone || '0000000000',
        departmentId,
        designation: String(designation || 'Assistant Professor').trim(),
        subject: subject ? String(subject).trim() : undefined,
        isClassAdvisor: Boolean(isClassAdvisor || role === 'CLASS_ADVISOR'),
        isHod: Boolean(isHod || role === 'HOD'),
        employmentStatus: 'active',
      });
      profile = faculty;
    } else if (role === 'SECURITY') {
      const secId = String(securityId || resolvedLoginId).trim();
      const security = await Security.create({
        institutionId: targetInstitutionId,
        campusId: campusId || undefined,
        userId: user._id,
        securityId: secId,
        fullName: resolvedFullName,
        email: normalizedEmail,
        mobileNumber: resolvedPhone || '0000000000',
        campus: String(campus).trim(),
        shift: String(shift).trim(),
        assignedLocation: String(assignedLocation).trim(),
      });
      profile = security;
    } else if (role === 'PARENT') {
      const parent = await Parent.create({
        institutionId: targetInstitutionId,
        userId: user._id,
        fullName: String(parentName || resolvedFullName).trim(),
        email: normalizedEmail,
        mobileNumber: resolvedPhone,
        preferredChannel: 'in_app',
      });
      if (studentId) {
        await ParentStudentLink.create({
          institutionId: targetInstitutionId,
          parentId: parent._id,
          studentId,
          relationship: relationship || 'Guardian',
          isPrimary: true,
        });
      }
      profile = parent;
    }
  } catch (err) {
    // Rollback user if profile creation fails so no orphan auth account remains
    await User.findByIdAndDelete(user._id);
    throw err;
  }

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
      _id: user._id,
      email: user.email,
      institutionalId: user.institutionalId,
      fullName: user.fullName,
      phone: user.phone,
      role: user.role,
      profile,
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

  let profile: unknown = null;
  if (user.role === 'STUDENT') {
    profile = await Student.findOne({ userId: user._id })
      .populate('departmentId', 'name code')
      .populate('programmeId', 'name code')
      .populate('academicYearId', 'name')
      .populate('batchId', 'name')
      .populate('semesterId', 'name number')
      .populate('sectionId', 'name')
      .lean();
  } else if (['FACULTY', 'CLASS_ADVISOR', 'HOD'].includes(user.role)) {
    profile = await Faculty.findOne({ userId: user._id })
      .populate('departmentId', 'name code')
      .lean();
  } else if (user.role === 'SECURITY') {
    profile = await Security.findOne({ userId: user._id }).lean();
  } else if (user.role === 'PARENT') {
    const parent = await Parent.findOne({ userId: user._id }).lean();
    if (parent) {
      const links = await ParentStudentLink.find({ parentId: parent._id })
        .populate('studentId', 'fullName registerNumber')
        .lean();
      profile = { ...parent, children: links };
    }
  }

  return sendSuccess(res, { ...user, profile }, 'User retrieved');
});

export const updateUser = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> = {
    _id: req.params.id,
    ...resolveInstitutionFilter(req),
  };
  const { fullName, email, phone, mobileNumber, institutionalId, loginId, role } = req.body;

  if ((role === 'SUPER_ADMIN' || role === 'COLLEGE_ADMIN') && req.user?.role !== 'SUPER_ADMIN') {
    throw ApiError.forbidden('Only Super Admin can assign Admin roles');
  }

  const resolvedPhone = phone !== undefined ? phone : mobileNumber;
  const resolvedLoginId = loginId !== undefined ? loginId : institutionalId;

  const user = await User.findOneAndUpdate(
    filter,
    {
      $set: {
        ...(fullName !== undefined ? { fullName: String(fullName).trim() } : {}),
        ...(email !== undefined ? { email: String(email).trim().toLowerCase() } : {}),
        ...(resolvedPhone !== undefined ? { phone: String(resolvedPhone).trim() } : {}),
        ...(resolvedLoginId !== undefined ? { institutionalId: String(resolvedLoginId).trim() } : {}),
        ...(role !== undefined ? { role } : {}),
      },
    },
    { new: true, runValidators: true }
  ).lean();

  if (!user) throw ApiError.notFound('User not found');

  // Sync common fields to linked profile
  if (user.role === 'STUDENT') {
    await Student.findOneAndUpdate(
      { userId: user._id },
      {
        $set: {
          ...(fullName !== undefined ? { fullName: user.fullName } : {}),
          ...(email !== undefined ? { email: user.email } : {}),
          ...(resolvedPhone !== undefined ? { mobileNumber: user.phone } : {}),
        },
      }
    );
  } else if (['FACULTY', 'CLASS_ADVISOR', 'HOD'].includes(user.role)) {
    await Faculty.findOneAndUpdate(
      { userId: user._id },
      {
        $set: {
          ...(fullName !== undefined ? { fullName: user.fullName } : {}),
          ...(email !== undefined ? { email: user.email } : {}),
          ...(resolvedPhone !== undefined ? { phone: user.phone } : {}),
        },
      }
    );
  } else if (user.role === 'SECURITY') {
    await Security.findOneAndUpdate(
      { userId: user._id },
      {
        $set: {
          ...(fullName !== undefined ? { fullName: user.fullName } : {}),
          ...(email !== undefined ? { email: user.email } : {}),
          ...(resolvedPhone !== undefined ? { mobileNumber: user.phone } : {}),
        },
      }
    );
  } else if (user.role === 'PARENT') {
    await Parent.findOneAndUpdate(
      { userId: user._id },
      {
        $set: {
          ...(fullName !== undefined ? { fullName: user.fullName } : {}),
          ...(email !== undefined ? { email: user.email } : {}),
          ...(resolvedPhone !== undefined ? { mobileNumber: user.phone } : {}),
        },
      }
    );
  }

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

export const resetUserPassword = asyncHandler(async (req: Request, res: Response) => {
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

  const user = await User.findOne(filter);
  if (!user) throw ApiError.notFound('User not found');

  if (user.role === 'SUPER_ADMIN' && req.user?.role !== 'SUPER_ADMIN') {
    throw ApiError.forbidden('Only Super Admin can reset a Super Admin password');
  }

  const passwordHash = await bcrypt.hash(String(newPassword), 10);
  await User.findByIdAndUpdate(user._id, {
    $set: {
      passwordHash,
      mustChangePassword: false,
      failedLoginAttempts: 0,
      lockedUntil: undefined,
      ...(user.status === 'locked' ? { status: 'active' } : {}),
    },
  });

  await AuditLog.create({
    institutionId: user.institutionId,
    actorId: req.user?.userId,
    actorRole: req.user?.role,
    action: 'RESET_USER_PASSWORD',
    resourceType: 'User',
    resourceId: user._id.toString(),
    description: `Admin reset password for user ${user.email}`,
    ipAddress: req.ip,
  });

  return sendSuccess(res, null, 'User password reset successfully');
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

  // Clean up role-specific profile
  const student = await Student.findOne({ userId: user._id });
  if (student) {
    await Promise.all([
      StudentEnrollment.deleteMany({ studentId: student._id }),
      ParentStudentLink.deleteMany({ studentId: student._id }),
      Student.findByIdAndDelete(student._id),
    ]);
  }
  await Faculty.deleteOne({ userId: user._id });
  await Security.deleteOne({ userId: user._id });
  const parent = await Parent.findOne({ userId: user._id });
  if (parent) {
    await Promise.all([
      ParentStudentLink.deleteMany({ parentId: parent._id }),
      Parent.findByIdAndDelete(parent._id),
    ]);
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
