import { Request, Response } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import QRCode from 'qrcode';
import ExcelJS from 'exceljs';
import { parse } from 'csv-parse/sync';
import fs from 'fs';
import { asyncHandler } from '../utils/asyncHandler';
import { buildPagination, parsePaginationQuery, sendSuccess } from '../utils/ApiResponse';
import { ApiError } from '../utils/ApiError';
import { resolveInstitutionFilter, resolveWriteInstitutionId } from '../middleware/auth';
import {
  assertStudentInDepartmentScope,
  getFacultyDepartmentContext,
  isDepartmentScopedRole,
} from '../utils/departmentAccess';
import {
  AIRecommendation,
  AttendancePrediction,
  AttendanceRecord,
  AuditLog,
  Faculty,
  FacultyAssignment,
  ClassAdvisorAssignment,
  GatePass,
  LateEntry,
  LeaveApplication,
  Notification,
  Parent,
  ParentStudentLink,
  Student,
  StudentEnrollment,
  StudentRiskAssessment,
  User,
} from '../models';
import { env } from '../config/env';

async function assertStudentAccess(req: Request, studentId: string) {
  const student = await Student.findById(studentId);
  if (!student) throw ApiError.notFound('Student not found');

  if (req.user?.role !== 'SUPER_ADMIN' && student.institutionId.toString() !== req.user?.institutionId) {
    throw ApiError.forbidden('Access denied to student from another institution');
  }

  if (req.user?.role === 'STUDENT' && student.userId.toString() !== req.user.userId) {
    throw ApiError.forbidden('Students can only access their own profile');
  }

  if (req.user?.role === 'PARENT') {
    const parent = await Parent.findOne({ userId: req.user.userId });
    if (!parent) throw ApiError.forbidden('Parent profile not found');
    const link = await ParentStudentLink.findOne({ parentId: parent._id, studentId: student._id });
    if (!link) throw ApiError.forbidden('You can only access your linked children');
  }

  await assertStudentInDepartmentScope(req, student);

  return student;
}

export const listStudents = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip, sortBy, sortOrder } = parsePaginationQuery(req.query);
  const filter: Record<string, unknown> = resolveInstitutionFilter(req);

  if (req.query.departmentId) filter.departmentId = req.query.departmentId;
  if (req.query.semesterId) filter.semesterId = req.query.semesterId;
  if (req.query.sectionId) filter.sectionId = req.query.sectionId;
  if (req.query.accountStatus) filter.accountStatus = req.query.accountStatus;

  // Faculty / Class Advisor / HOD scoping (always enforce assigned departmentId)
  if (isDepartmentScopedRole(req.user?.role)) {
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

  if (typeof req.query.search === 'string' && req.query.search.trim()) {
    const regex = new RegExp(req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [
      { fullName: regex },
      { registerNumber: regex },
      { studentIdCode: regex },
      { rollNumber: regex },
      { email: regex },
    ];
  }

  const [students, total] = await Promise.all([
    Student.find(filter)
      .populate('departmentId', 'name code')
      .populate('programmeId', 'name code')
      .populate('semesterId', 'name number')
      .populate('sectionId', 'name')
      .sort({ [sortBy]: sortOrder })
      .skip(skip)
      .limit(limit)
      .lean(),
    Student.countDocuments(filter),
  ]);

  return sendSuccess(res, students, 'Students retrieved', 200, buildPagination(page, limit, total));
});

export const getStudentById = asyncHandler(async (req: Request, res: Response) => {
  const id = String(req.params.id);
  await assertStudentAccess(req, id);
  const student = await Student.findById(id)
    .populate('departmentId', 'name code')
    .populate('programmeId', 'name code')
    .populate('academicYearId', 'name')
    .populate('semesterId', 'name number')
    .populate('sectionId', 'name')
    .lean();

  return sendSuccess(res, student, 'Student retrieved');
});

export const getStudentFullDetails = asyncHandler(async (req: Request, res: Response) => {
  const student = await assertStudentAccess(req, String(req.params.id));

  const [
    populatedStudent,
    enrollments,
    attendanceRecords,
    lateEntries,
    leaves,
    gatePasses,
    parentLinks,
    riskAssessments,
    predictions,
    recommendations,
    notifications,
    auditLogs,
  ] = await Promise.all([
    Student.findById(student._id)
      .populate('departmentId', 'name code')
      .populate('programmeId', 'name code')
      .populate('academicYearId', 'name')
      .populate('semesterId', 'name number')
      .populate('sectionId', 'name')
      .lean(),
    StudentEnrollment.find({ studentId: student._id })
      .populate('academicYearId', 'name')
      .populate('semesterId', 'name number')
      .populate('sectionId', 'name')
      .sort({ createdAt: -1 })
      .lean(),
    AttendanceRecord.find({ studentId: student._id })
      .populate('subjectId', 'name code')
      .sort({ date: -1 })
      .limit(100)
      .lean(),
    LateEntry.find({ studentId: student._id }).sort({ date: -1 }).limit(50).lean(),
    LeaveApplication.find({ studentId: student._id }).sort({ createdAt: -1 }).limit(50).lean(),
    GatePass.find({ studentId: student._id }).sort({ createdAt: -1 }).limit(50).lean(),
    ParentStudentLink.find({ studentId: student._id })
      .populate('parentId', 'fullName email mobileNumber preferredChannel')
      .lean(),
    StudentRiskAssessment.find({ studentId: student._id }).sort({ assessedAt: -1 }).limit(5).lean(),
    AttendancePrediction.find({ studentId: student._id }).sort({ predictedAt: -1 }).limit(5).lean(),
    AIRecommendation.find({ studentId: student._id, isDismissed: false }).sort({ generatedAt: -1 }).lean(),
    Notification.find({ studentId: student._id }).sort({ createdAt: -1 }).limit(30).lean(),
    AuditLog.find({ resourceId: student._id.toString() }).sort({ createdAt: -1 }).limit(30).lean(),
  ]);

  return sendSuccess(
    res,
    {
      student: populatedStudent,
      enrollments,
      attendanceRecords,
      lateEntries,
      leaves,
      gatePasses,
      parents: parentLinks,
      aiInsights: {
        latestRisk: riskAssessments[0] || null,
        latestPrediction: predictions[0] || null,
        recommendations,
      },
      communicationHistory: notifications,
      activityHistory: auditLogs,
    },
    'Student full details retrieved'
  );
});

export const createStudent = asyncHandler(async (req: Request, res: Response) => {
  const {
    studentIdCode,
    registerNumber,
    rollNumber,
    admissionNumber,
    fullName,
    email,
    mobileNumber,
    departmentId,
    programmeId,
    academicYearId,
    semesterId,
    currentSemesterNumber,
    sectionId,
    dateOfBirth,
    gender,
    address,
    transportType,
    hostelStatus,
    parentName,
    parentRelationship,
    parentMobileNumber,
    parentEmail,
    emergencyContact,
    password,
  } = req.body;

  if (req.user?.role === 'HOD') {
    const { departmentId: hodDeptId } = await getFacultyDepartmentContext(req);
    if (departmentId && departmentId.toString() !== hodDeptId.toString()) {
      throw ApiError.forbidden('HOD can only add students in their own department');
    }
  }

  const institutionId = await resolveWriteInstitutionId(req, { departmentId });

  const existingUser = await User.findOne({ email: email.toLowerCase() });
  if (existingUser) throw ApiError.conflict('A user with this email already exists');

  const existingReg = await Student.findOne({
    institutionId,
    registerNumber: registerNumber.trim(),
  }).lean();
  if (existingReg) throw ApiError.conflict('A student with this register number already exists');

  const resolvedIdCode = (studentIdCode || registerNumber).trim();
  const resolvedRoll = (rollNumber || registerNumber).trim();
  const resolvedAdmission = (admissionNumber || registerNumber).trim();

  if (password !== undefined && String(password).length > 0 && String(password).length < 8) {
    throw ApiError.badRequest('Password must be at least 8 characters');
  }

  const initialStatus = req.body.accountStatus === 'inactive' ? 'inactive' : 'active';
  const passwordHash = await bcrypt.hash(password || env.DEMO_PASSWORD, 10);
  const user = await User.create({
    institutionId,
    email: email.toLowerCase(),
    institutionalId: registerNumber.trim(),
    passwordHash,
    fullName,
    phone: mobileNumber,
    role: 'STUDENT',
    mustChangePassword: !password,
    status: initialStatus,
  });

  const qrIdToken = `CSAI-STU-${crypto.randomBytes(8).toString('hex').toUpperCase()}`;

  const student = await Student.create({
    institutionId,
    userId: user._id,
    studentIdCode: resolvedIdCode,
    registerNumber: registerNumber.trim(),
    rollNumber: resolvedRoll,
    admissionNumber: resolvedAdmission,
    fullName,
    email: email.toLowerCase(),
    mobileNumber,
    departmentId,
    programmeId,
    academicYearId,
    semesterId,
    currentSemesterNumber: currentSemesterNumber || 1,
    sectionId,
    dateOfBirth,
    gender,
    address,
    transportType: transportType || 'DAY_SCHOLAR',
    hostelStatus: Boolean(hostelStatus),
    parentName,
    parentRelationship,
    parentMobileNumber,
    parentEmail,
    emergencyContact,
    qrIdToken,
    accountStatus: req.body.accountStatus || 'active',
  });

  await StudentEnrollment.create({
    institutionId,
    studentId: student._id,
    departmentId,
    programmeId,
    academicYearId,
    semesterId,
    sectionId,
    rollNumber: resolvedRoll,
    status: 'active',
  });

  await AuditLog.create({
    institutionId,
    actorId: req.user?.userId,
    actorRole: req.user?.role,
    action: 'CREATE_STUDENT',
    resourceType: 'Student',
    resourceId: student._id.toString(),
    description: `Created student ${fullName} (${registerNumber})`,
    ipAddress: req.ip,
  });

  return sendSuccess(res, student, 'Student created successfully', 201);
});

export const updateStudent = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> = {
    _id: req.params.id,
    ...resolveInstitutionFilter(req),
  };

  if (req.body.departmentId) {
    await resolveWriteInstitutionId(req, { departmentId: req.body.departmentId });
  }

  const student = await Student.findOneAndUpdate(
    filter,
    { $set: req.body },
    { new: true, runValidators: true }
  );
  if (!student) throw ApiError.notFound('Student not found');

  if (req.body.fullName || req.body.accountStatus) {
    await User.findByIdAndUpdate(student.userId, {
      ...(req.body.fullName ? { fullName: req.body.fullName } : {}),
      ...(req.body.accountStatus
        ? { status: req.body.accountStatus === 'active' ? 'active' : 'inactive' }
        : {}),
    });
  }

  return sendSuccess(res, student, 'Student updated successfully');
});

export const deleteStudent = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> = {
    _id: req.params.id,
    ...resolveInstitutionFilter(req),
  };

  if (req.body.departmentId) {
    await resolveWriteInstitutionId(req, { departmentId: req.body.departmentId });
  }

  const student = await Student.findOne(filter);
  if (!student) throw ApiError.notFound('Student not found');

  await Promise.all([
    StudentEnrollment.deleteMany({ studentId: student._id }),
    ParentStudentLink.deleteMany({ studentId: student._id }),
    User.findByIdAndDelete(student.userId),
    Student.findByIdAndDelete(student._id),
  ]);

  await AuditLog.create({
    institutionId: student.institutionId,
    actorId: req.user?.userId,
    actorRole: req.user?.role,
    action: 'DELETE_STUDENT',
    resourceType: 'Student',
    resourceId: student._id.toString(),
    description: `Deleted student ${student.fullName} (${student.registerNumber})`,
    ipAddress: req.ip,
  });

  return sendSuccess(res, null, 'Student deleted successfully');
});

export const resetStudentPassword = asyncHandler(async (req: Request, res: Response) => {
  const { newPassword } = req.body;
  if (!newPassword || String(newPassword).length < 8) {
    throw ApiError.badRequest('New password must be at least 8 characters');
  }

  const filter: Record<string, unknown> = {
    _id: req.params.id,
    ...resolveInstitutionFilter(req),
  };
  const student = await Student.findOne(filter);
  if (!student) throw ApiError.notFound('Student not found');

  const passwordHash = await bcrypt.hash(String(newPassword), 10);
  await User.findByIdAndUpdate(student.userId, {
    $set: {
      passwordHash,
      mustChangePassword: false,
      failedLoginAttempts: 0,
      lockedUntil: undefined,
    },
  });

  await AuditLog.create({
    institutionId: student.institutionId,
    actorId: req.user?.userId,
    actorRole: req.user?.role,
    action: 'RESET_STUDENT_PASSWORD',
    resourceType: 'Student',
    resourceId: student._id.toString(),
    description: `Admin reset password for student ${student.registerNumber}`,
    ipAddress: req.ip,
  });

  return sendSuccess(res, null, 'Student password reset successfully');
});

export const updateStudentStatus = asyncHandler(async (req: Request, res: Response) => {
  const { accountStatus } = req.body;
  if (!['active', 'inactive', 'graduated', 'suspended'].includes(accountStatus)) {
    throw ApiError.badRequest('Invalid student status');
  }

  const filter: Record<string, unknown> = {
    _id: req.params.id,
    ...resolveInstitutionFilter(req),
  };
  const student = await Student.findOneAndUpdate(
    filter,
    { $set: { accountStatus } },
    { new: true }
  );
  if (!student) throw ApiError.notFound('Student not found');

  await User.findByIdAndUpdate(student.userId, {
    $set: { status: accountStatus === 'active' ? 'active' : 'inactive' },
  });

  await AuditLog.create({
    institutionId: student.institutionId,
    actorId: req.user?.userId,
    actorRole: req.user?.role,
    action: 'UPDATE_STUDENT_STATUS',
    resourceType: 'Student',
    resourceId: student._id.toString(),
    description: `Updated student ${student.registerNumber} status to ${accountStatus}`,
    ipAddress: req.ip,
  });

  return sendSuccess(res, student, `Student ${accountStatus === 'active' ? 'activated' : 'deactivated'} successfully`);
});

export const getStudentQrCode = asyncHandler(async (req: Request, res: Response) => {
  const student = await assertStudentAccess(req, String(req.params.id));
  const qrDataUrl = await QRCode.toDataURL(
    JSON.stringify({
      type: 'STUDENT_ID',
      token: student.qrIdToken,
      registerNumber: student.registerNumber,
    })
  );
  return sendSuccess(res, { qrIdToken: student.qrIdToken, qrDataUrl }, 'Student QR ID generated');
});

export const promoteStudents = asyncHandler(async (req: Request, res: Response) => {
  const { studentIds, targetSemesterId, targetSemesterNumber, targetSectionId, targetAcademicYearId } =
    req.body;

  if (!Array.isArray(studentIds) || studentIds.length === 0) {
    throw ApiError.badRequest('studentIds array is required');
  }

  const instFilter = resolveInstitutionFilter(req);
  const students = await Student.find({ _id: { $in: studentIds }, ...instFilter });

  let promotedCount = 0;
  for (const stu of students) {
    await StudentEnrollment.updateMany(
      { studentId: stu._id, status: 'active' },
      { $set: { status: 'promoted' } }
    );

    stu.semesterId = targetSemesterId;
    stu.currentSemesterNumber = targetSemesterNumber;
    if (targetSectionId) stu.sectionId = targetSectionId;
    if (targetAcademicYearId) stu.academicYearId = targetAcademicYearId;
    await stu.save();

    await StudentEnrollment.create({
      institutionId: stu.institutionId,
      studentId: stu._id,
      departmentId: stu.departmentId,
      programmeId: stu.programmeId,
      academicYearId: targetAcademicYearId || stu.academicYearId,
      semesterId: targetSemesterId,
      sectionId: targetSectionId || stu.sectionId,
      rollNumber: stu.rollNumber,
      status: 'active',
      remarks: 'Promoted to next semester',
    });
    promotedCount++;
  }

  return sendSuccess(res, { promotedCount }, `${promotedCount} students promoted successfully`);
});

export const downloadImportTemplate = asyncHandler(async (_req: Request, res: Response) => {
  const csvContent =
    'studentIdCode,registerNumber,rollNumber,admissionNumber,fullName,email,mobileNumber,gender,transportType\n' +
    'STU2026001,2026CSE001,CSE001,ADM2026001,Aarav Kumar,aarav.k@campussync.example,9876543210,Male,DAY_SCHOLAR\n';
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="student_import_template.csv"');
  return res.send(csvContent);
});

export const bulkImportStudents = asyncHandler(async (req: Request, res: Response) => {
  if (!req.file) throw ApiError.badRequest('CSV file is required');
  const { departmentId, programmeId, academicYearId, semesterId, sectionId } = req.body;
  const institutionId = req.user?.institutionId;
  if (!institutionId) throw ApiError.forbidden('Institution context required');

  const fileContent = fs.readFileSync(req.file.path, 'utf-8');
  const records = parse(fileContent, { columns: true, skip_empty_lines: true, trim: true }) as Record<
    string,
    string
  >[];

  const errors: { row: number; error: string }[] = [];
  let createdCount = 0;

  for (let i = 0; i < records.length; i++) {
    const row = records[i];
    try {
      if (!row.registerNumber || !row.email || !row.fullName) {
        errors.push({ row: i + 2, error: 'Missing required registerNumber, email, or fullName' });
        continue;
      }

      const dup = await Student.findOne({ institutionId, registerNumber: row.registerNumber });
      if (dup) {
        errors.push({ row: i + 2, error: `Duplicate registerNumber: ${row.registerNumber}` });
        continue;
      }

      const passwordHash = await bcrypt.hash(env.DEMO_PASSWORD, 10);
      const user = await User.create({
        institutionId,
        email: row.email.toLowerCase(),
        institutionalId: row.registerNumber,
        passwordHash,
        fullName: row.fullName,
        phone: row.mobileNumber || '9000000000',
        role: 'STUDENT',
        mustChangePassword: true,
        status: 'active',
      });

      const stu = await Student.create({
        institutionId,
        userId: user._id,
        studentIdCode: row.studentIdCode || row.registerNumber,
        registerNumber: row.registerNumber,
        rollNumber: row.rollNumber || row.registerNumber,
        admissionNumber: row.admissionNumber || row.registerNumber,
        fullName: row.fullName,
        email: row.email.toLowerCase(),
        mobileNumber: row.mobileNumber || '9000000000',
        gender: (row.gender as 'Male' | 'Female' | 'Other') || 'Other',
        transportType:
          (row.transportType as 'DAY_SCHOLAR' | 'COLLEGE_BUS' | 'HOSTELLER' | 'OTHER') ||
          'DAY_SCHOLAR',
        departmentId,
        programmeId,
        academicYearId,
        semesterId,
        sectionId,
        qrIdToken: `CSAI-STU-${crypto.randomBytes(8).toString('hex').toUpperCase()}`,
      });

      await StudentEnrollment.create({
        institutionId,
        studentId: stu._id,
        departmentId,
        programmeId,
        academicYearId,
        semesterId,
        sectionId,
        rollNumber: stu.rollNumber,
        status: 'active',
      });
      createdCount++;
    } catch (err) {
      errors.push({ row: i + 2, error: (err as Error).message });
    }
  }

  fs.unlinkSync(req.file.path);

  return sendSuccess(
    res,
    { totalRows: records.length, createdCount, errorCount: errors.length, errors },
    'Bulk import processed'
  );
});

export const exportStudents = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> = resolveInstitutionFilter(req);
  if (req.query.departmentId) filter.departmentId = req.query.departmentId;
  if (req.query.sectionId) filter.sectionId = req.query.sectionId;

  if (isDepartmentScopedRole(req.user?.role)) {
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

  const students = await Student.find(filter)
    .populate('departmentId', 'name code')
    .populate('semesterId', 'name number')
    .populate('sectionId', 'name')
    .lean();

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Students');
  sheet.columns = [
    { header: 'Register Number', key: 'registerNumber', width: 18 },
    { header: 'Full Name', key: 'fullName', width: 25 },
    { header: 'Email', key: 'email', width: 28 },
    { header: 'Mobile', key: 'mobileNumber', width: 15 },
    { header: 'Department', key: 'department', width: 22 },
    { header: 'Semester', key: 'semester', width: 12 },
    { header: 'Section', key: 'section', width: 10 },
    { header: 'Status', key: 'accountStatus', width: 12 },
  ];

  for (const s of students) {
    sheet.addRow({
      registerNumber: s.registerNumber,
      fullName: s.fullName,
      email: s.email,
      mobileNumber: s.mobileNumber,
      department: (s.departmentId as { name?: string })?.name || '',
      semester: (s.semesterId as { name?: string })?.name || '',
      section: (s.sectionId as { name?: string })?.name || '',
      accountStatus: s.accountStatus,
    });
  }

  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', 'attachment; filename="students.xlsx"');
  await workbook.xlsx.write(res);
  res.end();
});
