import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { asyncHandler } from '../utils/asyncHandler';
import { buildPagination, parsePaginationQuery, sendSuccess } from '../utils/ApiResponse';
import { ApiError } from '../utils/ApiError';
import { resolveInstitutionFilter, resolveWriteInstitutionId } from '../middleware/auth';
import {
  AuditLog,
  ClassAdvisorAssignment,
  Faculty,
  FacultyAssignment,
  User,
} from '../models';
import { env } from '../config/env';

export const listFaculty = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip, sortBy, sortOrder } = parsePaginationQuery(req.query);
  const filter: Record<string, unknown> = resolveInstitutionFilter(req);

  if (req.query.departmentId) filter.departmentId = req.query.departmentId;
  if (req.query.employmentStatus) filter.employmentStatus = req.query.employmentStatus;
  if (typeof req.query.search === 'string' && req.query.search.trim()) {
    const regex = new RegExp(req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ fullName: regex }, { employeeId: regex }, { email: regex }];
  }

  const [faculty, total] = await Promise.all([
    Faculty.find(filter)
      .populate('departmentId', 'name code')
      .sort({ [sortBy]: sortOrder })
      .skip(skip)
      .limit(limit)
      .lean(),
    Faculty.countDocuments(filter),
  ]);

  return sendSuccess(res, faculty, 'Faculty retrieved', 200, buildPagination(page, limit, total));
});

export const getFacultyById = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> = {
    _id: req.params.id,
    ...resolveInstitutionFilter(req),
  };
  const faculty = await Faculty.findOne(filter).populate('departmentId', 'name code').lean();
  if (!faculty) throw ApiError.notFound('Faculty not found');

  const [subjectAssignments, advisorAssignments] = await Promise.all([
    FacultyAssignment.find({ facultyId: faculty._id, status: 'active' })
      .populate('subjectId', 'name code')
      .populate('sectionId', 'name')
      .populate('semesterId', 'name number')
      .lean(),
    ClassAdvisorAssignment.find({ facultyId: faculty._id, status: 'active' })
      .populate('sectionId', 'name')
      .populate('semesterId', 'name number')
      .lean(),
  ]);

  return sendSuccess(
    res,
    { faculty, subjectAssignments, advisorAssignments },
    'Faculty details retrieved'
  );
});

export const createFaculty = asyncHandler(async (req: Request, res: Response) => {
  const {
    employeeId,
    fullName,
    email,
    phone,
    departmentId,
    designation,
    qualification,
    joiningDate,
    isClassAdvisor,
    isHod,
    password,
  } = req.body;

  const institutionId = await resolveWriteInstitutionId(req, { departmentId });

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) throw ApiError.conflict('User with this email already exists');

  const additionalRoles: ('FACULTY' | 'CLASS_ADVISOR' | 'HOD')[] = [];
  if (isClassAdvisor) additionalRoles.push('CLASS_ADVISOR');
  if (isHod) additionalRoles.push('HOD');

  const primaryRole = isHod ? 'HOD' : isClassAdvisor ? 'CLASS_ADVISOR' : 'FACULTY';
  const passwordHash = await bcrypt.hash(password || env.DEMO_PASSWORD, 10);

  const user = await User.create({
    institutionId,
    email: email.toLowerCase(),
    institutionalId: employeeId,
    passwordHash,
    fullName,
    phone,
    role: primaryRole,
    additionalRoles: primaryRole === 'FACULTY' ? additionalRoles : ['FACULTY', ...additionalRoles],
    mustChangePassword: true,
    status: 'active',
  });

  const faculty = await Faculty.create({
    institutionId,
    userId: user._id,
    employeeId,
    fullName,
    email: email.toLowerCase(),
    phone,
    departmentId,
    designation,
    qualification,
    joiningDate,
    isClassAdvisor: Boolean(isClassAdvisor),
    isHod: Boolean(isHod),
    employmentStatus: 'active',
  });

  await AuditLog.create({
    institutionId,
    actorId: req.user?.userId,
    actorRole: req.user?.role,
    action: 'CREATE_FACULTY',
    resourceType: 'Faculty',
    resourceId: faculty._id.toString(),
    description: `Created faculty ${fullName} (${employeeId})`,
  });

  return sendSuccess(res, faculty, 'Faculty created successfully', 201);
});

export const updateFaculty = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> = {
    _id: req.params.id,
    ...resolveInstitutionFilter(req),
  };
  const faculty = await Faculty.findOneAndUpdate(
    filter,
    { $set: req.body },
    { new: true, runValidators: true }
  );
  if (!faculty) throw ApiError.notFound('Faculty not found');
  await User.findByIdAndUpdate(faculty.userId, {
    ...(req.body.fullName ? { fullName: req.body.fullName } : {}),
    ...(req.body.email ? { email: String(req.body.email).toLowerCase() } : {}),
    ...(req.body.phone ? { phone: req.body.phone } : {}),
  });
  return sendSuccess(res, faculty, 'Faculty updated');
});

export const resetFacultyPassword = asyncHandler(async (req: Request, res: Response) => {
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
  const faculty = await Faculty.findOne(filter);
  if (!faculty) throw ApiError.notFound('Faculty not found');

  const passwordHash = await bcrypt.hash(String(newPassword), 10);
  await User.findByIdAndUpdate(faculty.userId, {
    $set: {
      passwordHash,
      mustChangePassword: false,
      failedLoginAttempts: 0,
      lockedUntil: undefined,
    },
  });

  await AuditLog.create({
    institutionId: faculty.institutionId,
    actorId: req.user?.userId,
    actorRole: req.user?.role,
    action: 'RESET_FACULTY_PASSWORD',
    resourceType: 'Faculty',
    resourceId: faculty._id.toString(),
    description: `Reset password for faculty ${faculty.fullName} (${faculty.employeeId})`,
  });

  return sendSuccess(res, null, 'Faculty password reset successfully');
});

export const deleteFaculty = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> = {
    _id: req.params.id,
    ...resolveInstitutionFilter(req),
  };
  const faculty = await Faculty.findOne(filter);
  if (!faculty) throw ApiError.notFound('Faculty not found');

  await Promise.all([
    FacultyAssignment.deleteMany({ facultyId: faculty._id }),
    ClassAdvisorAssignment.deleteMany({ facultyId: faculty._id }),
    User.findByIdAndDelete(faculty.userId),
    Faculty.findByIdAndDelete(faculty._id),
  ]);

  await AuditLog.create({
    institutionId: faculty.institutionId,
    actorId: req.user?.userId,
    actorRole: req.user?.role,
    action: 'DELETE_FACULTY',
    resourceType: 'Faculty',
    resourceId: faculty._id.toString(),
    description: `Deleted faculty ${faculty.fullName} (${faculty.employeeId})`,
  });

  return sendSuccess(res, null, 'Faculty deleted successfully');
});

export const assignSubject = asyncHandler(async (req: Request, res: Response) => {
  const institutionId = req.user?.institutionId || req.body.institutionId;
  const { facultyId, departmentId, academicYearId, semesterId, sectionId, subjectId } = req.body;

  const assignment = await FacultyAssignment.findOneAndUpdate(
    { institutionId, facultyId, semesterId, sectionId, subjectId },
    { $set: { departmentId, academicYearId, status: 'active' } },
    { upsert: true, new: true }
  );

  return sendSuccess(res, assignment, 'Subject assigned to faculty', 201);
});

export const assignClassAdvisor = asyncHandler(async (req: Request, res: Response) => {
  const institutionId = req.user?.institutionId || req.body.institutionId;
  const { facultyId, departmentId, academicYearId, semesterId, sectionId } = req.body;

  const assignment = await ClassAdvisorAssignment.findOneAndUpdate(
    { institutionId, academicYearId, semesterId, sectionId, facultyId },
    { $set: { departmentId, status: 'active', isPrimary: true } },
    { upsert: true, new: true }
  );

  const faculty = await Faculty.findByIdAndUpdate(
    facultyId,
    { $set: { isClassAdvisor: true } },
    { new: true }
  );
  if (faculty) {
    await User.findByIdAndUpdate(faculty.userId, {
      $addToSet: { additionalRoles: 'CLASS_ADVISOR' },
    });
  }

  return sendSuccess(res, assignment, 'Class advisor assigned', 201);
});

export const getMyAssignments = asyncHandler(async (req: Request, res: Response) => {
  const faculty = await Faculty.findOne({ userId: req.user?.userId }).lean();
  if (!faculty) throw ApiError.notFound('Faculty profile not found');

  const [subjects, advisorClasses] = await Promise.all([
    FacultyAssignment.find({ facultyId: faculty._id, status: 'active' })
      .populate('subjectId', 'name code subjectType')
      .populate('sectionId', 'name')
      .populate('semesterId', 'name number')
      .populate('departmentId', 'name code')
      .lean(),
    ClassAdvisorAssignment.find({ facultyId: faculty._id, status: 'active' })
      .populate('sectionId', 'name')
      .populate('semesterId', 'name number')
      .populate('departmentId', 'name code')
      .lean(),
  ]);

  return sendSuccess(res, { faculty, subjects, advisorClasses }, 'Faculty assignments retrieved');
});
