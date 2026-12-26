import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { createApp } from '../app';
import {
  AcademicYear,
  Batch,
  Department,
  Faculty,
  Institution,
  Parent,
  ParentStudentLink,
  Programme,
  Role,
  Section,
  Security,
  Semester,
  Student,
  User,
} from '../models';

const app = createApp();
const TEST_DB_URI = 'mongodb://127.0.0.1:27017/campus_sync_ai_test_rbac';

let superAdminToken = '';
let collegeAdminToken = '';
let institutionId = '';
let deptId = '';
let progId = '';
let yearId = '';
let batchId = '';
let semId = '';
let secId = '';

beforeAll(async () => {
  await mongoose.connect(TEST_DB_URI);
  await mongoose.connection.dropDatabase();

  await Role.create([
    { name: 'SUPER_ADMIN', displayName: 'Super Admin', description: 'Super Admin', permissions: ['*'] },
    { name: 'COLLEGE_ADMIN', displayName: 'College Admin', description: 'Admin', permissions: ['users.manage'] },
    { name: 'FACULTY', displayName: 'Faculty', description: 'Faculty', permissions: ['attendance.mark'] },
    { name: 'SECURITY', displayName: 'Security', description: 'Security', permissions: ['gate.manage'] },
    { name: 'STUDENT', displayName: 'Student', description: 'Student', permissions: ['self.read'] },
    { name: 'PARENT', displayName: 'Parent', description: 'Parent', permissions: ['child.read'] },
  ]);

  const inst = await Institution.create({
    name: 'Test Campus University',
    code: 'TCU',
    email: 'info@tcu.edu',
    phone: '+91 9876543210',
    address: '1 Campus Road',
    city: 'Chennai',
    state: 'TN',
    country: 'India',
    status: 'active',
  });
  institutionId = inst._id.toString();

  const dept = await Department.create({
    institutionId: inst._id,
    name: 'Computer Science',
    code: 'CSE',
    status: 'active',
  });
  deptId = dept._id.toString();

  const prog = await Programme.create({
    institutionId: inst._id,
    departmentId: dept._id,
    name: 'B.Tech CSE',
    code: 'BTCSE',
    durationYears: 4,
    totalSemesters: 8,
    degreeType: 'UG',
  });
  progId = prog._id.toString();

  const year = await AcademicYear.create({
    institutionId: inst._id,
    name: '2025-2026',
    startDate: new Date('2025-06-01'),
    endDate: new Date('2026-05-31'),
    isCurrent: true,
  });
  yearId = year._id.toString();

  const batch = await Batch.create({
    institutionId: inst._id,
    programmeId: prog._id,
    name: '2025-2029',
    startYear: 2025,
    endYear: 2029,
  });
  batchId = batch._id.toString();

  const sem = await Semester.create({
    institutionId: inst._id,
    academicYearId: year._id,
    name: 'Semester 1',
    number: 1,
    startDate: new Date('2025-06-01'),
    endDate: new Date('2025-11-30'),
  });
  semId = sem._id.toString();

  const sec = await Section.create({
    institutionId: inst._id,
    departmentId: dept._id,
    programmeId: prog._id,
    academicYearId: year._id,
    semesterId: sem._id,
    name: 'A',
  });
  secId = sec._id.toString();

  const passwordHash = await bcrypt.hash('SuperPass1!', 10);
  await User.create({
    institutionId: inst._id,
    email: 'super@tcu.edu',
    institutionalId: 'SUP001',
    passwordHash,
    fullName: 'Super Admin',
    role: 'SUPER_ADMIN',
    status: 'active',
  });

  const loginRes = await request(app).post('/api/v1/auth/login').send({
    emailOrId: 'super@tcu.edu',
    password: 'SuperPass1!',
  });
  expect(loginRes.status).toBe(200);
  superAdminToken = loginRes.body.data.accessToken;
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

describe('Admin-Controlled User Registration & Role-Based Login', () => {
  let createdStudentId = '';
  let unlinkedStudentId = '';
  let createdStudentUserId = '';

  it('blocks public self-registration', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Hacker',
      email: 'hacker@tcu.edu',
      phone: '+91 9999999999',
      role: 'STUDENT',
      password: 'Password1!',
      confirmPassword: 'Password1!',
    });
    expect(res.status).toBe(403);
  });

  it('rejects mismatched passwords when admin creates a user', async () => {
    const res = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        fullName: 'Mismatch User',
        email: 'mismatch@tcu.edu',
        phone: '+91 9876543210',
        role: 'SECURITY',
        loginId: 'SEC999',
        securityId: 'SEC999',
        campus: 'Main Campus',
        shift: 'Morning',
        assignedLocation: 'Gate 1',
        password: 'Password1!',
        confirmPassword: 'DifferentPassword1!',
      });
    expect(res.status).toBe(400);
  });

  it('creates Admin (Super Admin only), Student, Faculty, Security, and Parent and logs in each role', async () => {
    // 1. Create College Admin (as Super Admin)
    const adminRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        institutionId,
        fullName: 'College Admin One',
        email: 'cadmin@tcu.edu',
        phone: '+91 9876500001',
        role: 'COLLEGE_ADMIN',
        loginId: 'CADM001',
        password: 'AdminPass1!',
        confirmPassword: 'AdminPass1!',
      });
    expect(adminRes.status).toBe(201);

    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      emailOrId: 'CADM001',
      password: 'AdminPass1!',
    });
    expect(adminLogin.status).toBe(200);
    expect(adminLogin.body.data.user.role).toBe('COLLEGE_ADMIN');
    collegeAdminToken = adminLogin.body.data.accessToken;

    // College Admin CANNOT create Admin accounts
    const forbiddenAdminCreate = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${collegeAdminToken}`)
      .send({
        fullName: 'Unauthorized Admin',
        email: 'unauthadmin@tcu.edu',
        phone: '+91 9876500002',
        role: 'COLLEGE_ADMIN',
        loginId: 'CADM002',
        password: 'AdminPass1!',
        confirmPassword: 'AdminPass1!',
      });
    expect(forbiddenAdminCreate.status).toBe(403);

    // 2. Create Student
    const stuRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${collegeAdminToken}`)
      .send({
        fullName: 'Aarav Student',
        email: 'aarav.stu@tcu.edu',
        phone: '+91 9876500010',
        role: 'STUDENT',
        loginId: '25CS001',
        registerNumber: '25CS001',
        departmentId: deptId,
        programmeId: progId,
        academicYearId: yearId,
        batchId,
        semesterId: semId,
        sectionId: secId,
        password: 'StudentPass1!',
        confirmPassword: 'StudentPass1!',
      });
    expect(stuRes.status).toBe(201);
    createdStudentId = stuRes.body.data.profile._id;
    createdStudentUserId = stuRes.body.data._id;

    // Create a second unlinked student for parent isolation test
    const stu2Res = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${collegeAdminToken}`)
      .send({
        fullName: 'Other Student',
        email: 'other.stu@tcu.edu',
        phone: '+91 9876500011',
        role: 'STUDENT',
        loginId: '25CS002',
        registerNumber: '25CS002',
        departmentId: deptId,
        programmeId: progId,
        academicYearId: yearId,
        semesterId: semId,
        sectionId: secId,
        password: 'StudentPass1!',
        confirmPassword: 'StudentPass1!',
      });
    expect(stu2Res.status).toBe(201);
    unlinkedStudentId = stu2Res.body.data.profile._id;

    const stuLogin = await request(app).post('/api/v1/auth/login').send({
      emailOrId: '25CS001',
      password: 'StudentPass1!',
    });
    expect(stuLogin.status).toBe(200);
    expect(stuLogin.body.data.user.role).toBe('STUDENT');

    // Student cannot create users
    const stuForbidden = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${stuLogin.body.data.accessToken}`)
      .send({
        fullName: 'Bad',
        email: 'bad@tcu.edu',
        role: 'STUDENT',
        password: 'Password1!',
      });
    expect(stuForbidden.status).toBe(403);

    // 3. Create Faculty
    const facRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${collegeAdminToken}`)
      .send({
        fullName: 'Prof. Divya',
        email: 'divya.fac@tcu.edu',
        phone: '+91 9876500020',
        role: 'FACULTY',
        loginId: 'FAC101',
        employeeId: 'FAC101',
        departmentId: deptId,
        designation: 'Assistant Professor',
        subject: 'Algorithms',
        password: 'FacultyPass1!',
        confirmPassword: 'FacultyPass1!',
      });
    expect(facRes.status).toBe(201);

    const facLogin = await request(app).post('/api/v1/auth/login').send({
      emailOrId: 'divya.fac@tcu.edu',
      password: 'FacultyPass1!',
    });
    expect(facLogin.status).toBe(200);
    expect(facLogin.body.data.user.role).toBe('FACULTY');

    // 4. Create Security
    const secRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${collegeAdminToken}`)
      .send({
        fullName: 'Raju Security',
        email: 'raju.sec@tcu.edu',
        phone: '+91 9876500030',
        role: 'SECURITY',
        loginId: 'SEC101',
        securityId: 'SEC101',
        campus: 'Main Campus',
        shift: 'Morning',
        assignedLocation: 'North Gate',
        password: 'SecurityPass1!',
        confirmPassword: 'SecurityPass1!',
      });
    expect(secRes.status).toBe(201);

    const secLogin = await request(app).post('/api/v1/auth/login').send({
      emailOrId: 'SEC101',
      password: 'SecurityPass1!',
    });
    expect(secLogin.status).toBe(200);
    expect(secLogin.body.data.user.role).toBe('SECURITY');

    // Security cannot access /users
    const secUsersForbidden = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${secLogin.body.data.accessToken}`);
    expect(secUsersForbidden.status).toBe(403);

    // 5. Create Parent linked to Aarav Student
    const parRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${collegeAdminToken}`)
      .send({
        fullName: 'Ramesh Parent',
        parentName: 'Ramesh Parent',
        email: 'ramesh.par@tcu.edu',
        phone: '+91 9876500040',
        parentMobileNumber: '+91 9876500040',
        role: 'PARENT',
        loginId: 'PAR101',
        relationship: 'Father',
        studentId: createdStudentId,
        password: 'ParentPass1!',
        confirmPassword: 'ParentPass1!',
      });
    expect(parRes.status).toBe(201);

    const parLogin = await request(app).post('/api/v1/auth/login').send({
      emailOrId: 'PAR101',
      password: 'ParentPass1!',
    });
    expect(parLogin.status).toBe(200);
    expect(parLogin.body.data.user.role).toBe('PARENT');

    // Parent CAN access linked student, CANNOT access unlinked student
    const linkedGet = await request(app)
      .get(`/api/v1/students/${createdStudentId}`)
      .set('Authorization', `Bearer ${parLogin.body.data.accessToken}`);
    expect(linkedGet.status).toBe(200);

    const unlinkedGet = await request(app)
      .get(`/api/v1/students/${unlinkedStudentId}`)
      .set('Authorization', `Bearer ${parLogin.body.data.accessToken}`);
    expect(unlinkedGet.status).toBe(403);
  });

  it('prevents duplicate email, loginId, and role-specific IDs', async () => {
    const dupEmail = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${collegeAdminToken}`)
      .send({
        fullName: 'Dup Email',
        email: 'aarav.stu@tcu.edu',
        phone: '+91 9876500099',
        role: 'SECURITY',
        loginId: 'SEC888',
        securityId: 'SEC888',
        campus: 'Main',
        shift: 'Night',
        assignedLocation: 'Gate 2',
        password: 'Password1!',
        confirmPassword: 'Password1!',
      });
    expect(dupEmail.status).toBe(409);

    const dupLoginId = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${collegeAdminToken}`)
      .send({
        fullName: 'Dup Login',
        email: 'newemail@tcu.edu',
        phone: '+91 9876500099',
        role: 'SECURITY',
        loginId: 'SEC101',
        securityId: 'SEC889',
        campus: 'Main',
        shift: 'Night',
        assignedLocation: 'Gate 2',
        password: 'Password1!',
        confirmPassword: 'Password1!',
      });
    expect(dupLoginId.status).toBe(409);
  });

  it('supports Admin Reset Password and Delete User cleanup', async () => {
    const resetRes = await request(app)
      .patch(`/api/v1/users/${createdStudentUserId}/reset-password`)
      .set('Authorization', `Bearer ${collegeAdminToken}`)
      .send({
        newPassword: 'ResetPass2!',
        confirmPassword: 'ResetPass2!',
      });
    expect(resetRes.status).toBe(200);

    const loginNew = await request(app).post('/api/v1/auth/login').send({
      emailOrId: '25CS001',
      password: 'ResetPass2!',
    });
    expect(loginNew.status).toBe(200);

    const delRes = await request(app)
      .delete(`/api/v1/users/${createdStudentUserId}`)
      .set('Authorization', `Bearer ${collegeAdminToken}`);
    expect(delRes.status).toBe(200);

    const deletedStudent = await Student.findById(createdStudentId);
    expect(deletedStudent).toBeNull();
  });
});
