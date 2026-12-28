import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { createApp } from '../app';
import {
  AcademicYear,
  AttendanceSession,
  Department,
  Faculty,
  FacultyAssignment,
  Institution,
  Notification,
  Parent,
  ParentStudentLink,
  Period,
  Programme,
  Role,
  Section,
  Semester,
  Student,
  Subject,
  User,
} from '../models';

const app = createApp();
const TEST_DB_URI = 'mongodb://127.0.0.1:27017/campus_sync_ai_test_att_hod';

let adminToken = '';
let cseHodToken = '';
let eceHodToken = '';
let cseFacToken = '';
let cseStuToken = '';
let cseParToken = '';
let eceStuToken = '';

let cseDeptId = '';
let yearId = '';
let semId = '';
let cseSecAId = '';
let eceSecAId = '';
let cseSubId = '';
let eceSubId = '';
let cseStuId = '';
let cseStu2Id = '';
let cseHodUserId = '';
let sessionId = '';

beforeAll(async () => {
  await mongoose.connect(TEST_DB_URI);
  await mongoose.connection.dropDatabase();

  await Role.create([
    { name: 'COLLEGE_ADMIN', displayName: 'College Admin', description: 'Admin', permissions: ['*'] },
    { name: 'HOD', displayName: 'HOD', description: 'HOD', permissions: ['*'] },
    { name: 'FACULTY', displayName: 'Faculty', description: 'Faculty', permissions: ['attendance.mark'] },
    { name: 'STUDENT', displayName: 'Student', description: 'Student', permissions: ['self.read'] },
    { name: 'PARENT', displayName: 'Parent', description: 'Parent', permissions: ['child.read'] },
  ]);

  const inst = await Institution.create({
    name: 'Att HOD Inst',
    code: 'AHI',
    email: 'ahi@edu.test',
    phone: '+91 9876543210',
    address: '1 Rd',
    city: 'Chennai',
    state: 'TN',
    country: 'India',
  });

  const cseDept = await Department.create({ institutionId: inst._id, name: 'Computer Science', code: 'CSE' });
  const eceDept = await Department.create({ institutionId: inst._id, name: 'Electronics', code: 'ECE' });
  cseDeptId = cseDept._id.toString();

  const cseProg = await Programme.create({
    institutionId: inst._id,
    departmentId: cseDept._id,
    name: 'B.Tech CSE',
    code: 'BTCSE',
    durationYears: 4,
    totalSemesters: 8,
    degreeType: 'UG',
  });
  const eceProg = await Programme.create({
    institutionId: inst._id,
    departmentId: eceDept._id,
    name: 'B.Tech ECE',
    code: 'BTECE',
    durationYears: 4,
    totalSemesters: 8,
    degreeType: 'UG',
  });

  const year = await AcademicYear.create({
    institutionId: inst._id,
    name: '2025-26',
    startDate: new Date('2025-06-01'),
    endDate: new Date('2026-05-31'),
    isCurrent: true,
  });
  yearId = year._id.toString();

  const sem = await Semester.create({
    institutionId: inst._id,
    academicYearId: year._id,
    name: 'Sem 1',
    number: 1,
    startDate: new Date('2025-06-01'),
    endDate: new Date('2025-11-30'),
  });
  semId = sem._id.toString();

  const cseSecA = await Section.create({
    institutionId: inst._id,
    departmentId: cseDept._id,
    programmeId: cseProg._id,
    academicYearId: year._id,
    semesterId: sem._id,
    name: 'A',
  });
  const eceSecA = await Section.create({
    institutionId: inst._id,
    departmentId: eceDept._id,
    programmeId: eceProg._id,
    academicYearId: year._id,
    semesterId: sem._id,
    name: 'A',
  });
  cseSecAId = cseSecA._id.toString();
  eceSecAId = eceSecA._id.toString();

  const cseSub = await Subject.create({
    institutionId: inst._id,
    departmentId: cseDept._id,
    programmeId: cseProg._id,
    semesterNumber: 1,
    name: 'Operating Systems',
    code: 'CS201',
  });
  const eceSub = await Subject.create({
    institutionId: inst._id,
    departmentId: eceDept._id,
    programmeId: eceProg._id,
    semesterNumber: 1,
    name: 'Signals',
    code: 'EC201',
  });
  cseSubId = cseSub._id.toString();
  eceSubId = eceSub._id.toString();

  await Period.create({ institutionId: inst._id, periodNumber: 1, name: 'Period 1', startTime: '09:00', endTime: '09:50' });

  const passwordHash = await bcrypt.hash('Pass1234!', 10);

  await User.create({
    institutionId: inst._id,
    email: 'admin@ahi.edu',
    passwordHash,
    fullName: 'Admin User',
    role: 'COLLEGE_ADMIN',
    status: 'active',
  });

  const cseHodUser = await User.create({
    institutionId: inst._id,
    email: 'csehod@ahi.edu',
    passwordHash,
    fullName: 'CSE HOD',
    role: 'HOD',
    status: 'active',
  });
  cseHodUserId = cseHodUser._id.toString();
  await Faculty.create({
    institutionId: inst._id,
    userId: cseHodUser._id,
    employeeId: 'HODCSE',
    fullName: 'CSE HOD',
    email: 'csehod@ahi.edu',
    phone: '+91 9876500001',
    departmentId: cseDept._id,
    designation: 'HOD',
    isHod: true,
  });

  const eceHodUser = await User.create({
    institutionId: inst._id,
    email: 'ecehod@ahi.edu',
    passwordHash,
    fullName: 'ECE HOD',
    role: 'HOD',
    status: 'active',
  });
  await Faculty.create({
    institutionId: inst._id,
    userId: eceHodUser._id,
    employeeId: 'HODECE',
    fullName: 'ECE HOD',
    email: 'ecehod@ahi.edu',
    phone: '+91 9876500002',
    departmentId: eceDept._id,
    designation: 'HOD',
    isHod: true,
  });

  const cseFacUser = await User.create({
    institutionId: inst._id,
    email: 'csefac@ahi.edu',
    passwordHash,
    fullName: 'CSE Faculty',
    role: 'FACULTY',
    status: 'active',
  });
  const cseFac = await Faculty.create({
    institutionId: inst._id,
    userId: cseFacUser._id,
    employeeId: 'FACCSE',
    fullName: 'CSE Faculty',
    email: 'csefac@ahi.edu',
    phone: '+91 9876500003',
    departmentId: cseDept._id,
    designation: 'Professor',
  });
  await FacultyAssignment.create({
    institutionId: inst._id,
    facultyId: cseFac._id,
    departmentId: cseDept._id,
    academicYearId: year._id,
    semesterId: sem._id,
    sectionId: cseSecA._id,
    subjectId: cseSub._id,
    status: 'active',
  });

  const cseStuUser = await User.create({
    institutionId: inst._id,
    email: 'stucse1@ahi.edu',
    passwordHash,
    fullName: 'CSE Student 1',
    role: 'STUDENT',
    status: 'active',
  });
  const cseStu1 = await Student.create({
    institutionId: inst._id,
    userId: cseStuUser._id,
    studentIdCode: 'CSEA1',
    registerNumber: 'CSEA1',
    rollNumber: 'CSEA1',
    admissionNumber: 'CSEA1',
    fullName: 'CSE Student 1',
    email: 'stucse1@ahi.edu',
    mobileNumber: '+91 9876500011',
    departmentId: cseDept._id,
    programmeId: cseProg._id,
    academicYearId: year._id,
    semesterId: sem._id,
    sectionId: cseSecA._id,
    qrIdToken: 'QR1',
  });
  cseStuId = cseStu1._id.toString();

  const cseStu2User = await User.create({
    institutionId: inst._id,
    email: 'stucse2@ahi.edu',
    passwordHash,
    fullName: 'CSE Student 2',
    role: 'STUDENT',
    status: 'active',
  });
  const cseStu2 = await Student.create({
    institutionId: inst._id,
    userId: cseStu2User._id,
    studentIdCode: 'CSEA2',
    registerNumber: 'CSEA2',
    rollNumber: 'CSEA2',
    admissionNumber: 'CSEA2',
    fullName: 'CSE Student 2',
    email: 'stucse2@ahi.edu',
    mobileNumber: '+91 9876500012',
    departmentId: cseDept._id,
    programmeId: cseProg._id,
    academicYearId: year._id,
    semesterId: sem._id,
    sectionId: cseSecA._id,
    qrIdToken: 'QR2',
  });
  cseStu2Id = cseStu2._id.toString();

  const eceStuUser = await User.create({
    institutionId: inst._id,
    email: 'stuece@ahi.edu',
    passwordHash,
    fullName: 'ECE Student',
    role: 'STUDENT',
    status: 'active',
  });
  await Student.create({
    institutionId: inst._id,
    userId: eceStuUser._id,
    studentIdCode: 'ECEA1',
    registerNumber: 'ECEA1',
    rollNumber: 'ECEA1',
    admissionNumber: 'ECEA1',
    fullName: 'ECE Student',
    email: 'stuece@ahi.edu',
    mobileNumber: '+91 9876500013',
    departmentId: eceDept._id,
    programmeId: eceProg._id,
    academicYearId: year._id,
    semesterId: sem._id,
    sectionId: eceSecA._id,
    qrIdToken: 'QR3',
  });

  const cseParUser = await User.create({
    institutionId: inst._id,
    email: 'parcse@ahi.edu',
    passwordHash,
    fullName: 'CSE Parent',
    role: 'PARENT',
    status: 'active',
  });
  const csePar = await Parent.create({
    institutionId: inst._id,
    userId: cseParUser._id,
    fullName: 'CSE Parent',
    email: 'parcse@ahi.edu',
    mobileNumber: '+91 9876500020',
  });
  await ParentStudentLink.create({
    institutionId: inst._id,
    parentId: csePar._id,
    studentId: cseStu1._id,
    relationship: 'Father',
  });

  const login = async (email: string) => {
    const res = await request(app).post('/api/v1/auth/login').send({ emailOrId: email, password: 'Pass1234!' });
    return res.body.data.accessToken as string;
  };

  adminToken = await login('admin@ahi.edu');
  cseHodToken = await login('csehod@ahi.edu');
  eceHodToken = await login('ecehod@ahi.edu');
  cseFacToken = await login('csefac@ahi.edu');
  cseStuToken = await login('stucse1@ahi.edu');
  cseParToken = await login('parcse@ahi.edu');
  eceStuToken = await login('stuece@ahi.edu');
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

describe('Faculty -> HOD -> Admin Attendance Workflow', () => {
  const testDate = '2026-04-10';

  it('allows assigned faculty to start & submit attendance (Pending HOD Verification) and blocks duplicates', async () => {
    const unauthStart = await request(app)
      .post('/api/v1/attendance/sessions')
      .set('Authorization', `Bearer ${cseFacToken}`)
      .send({
        departmentId: cseDeptId,
        academicYearId: yearId,
        semesterId: semId,
        sectionId: eceSecAId,
        subjectId: eceSubId,
        date: testDate,
        periodNumber: 1,
      });
    expect(unauthStart.status).toBe(403);

    const startRes = await request(app)
      .post('/api/v1/attendance/sessions')
      .set('Authorization', `Bearer ${cseFacToken}`)
      .send({
        departmentId: cseDeptId,
        academicYearId: yearId,
        semesterId: semId,
        sectionId: cseSecAId,
        subjectId: cseSubId,
        date: testDate,
        periodNumber: 1,
      });
    expect(startRes.status).toBe(201);
    expect(startRes.body.data.session.status).toBe('DRAFT');
    sessionId = startRes.body.data.session._id;

    // Duplicate session blocked
    const dupRes = await request(app)
      .post('/api/v1/attendance/sessions')
      .set('Authorization', `Bearer ${cseFacToken}`)
      .send({
        departmentId: cseDeptId,
        academicYearId: yearId,
        semesterId: semId,
        sectionId: cseSecAId,
        subjectId: cseSubId,
        date: testDate,
        periodNumber: 1,
      });
    expect(dupRes.status).toBe(409);

    // Submit attendance
    const submitRes = await request(app)
      .post(`/api/v1/attendance/sessions/${sessionId}/submit`)
      .set('Authorization', `Bearer ${cseFacToken}`)
      .send({
        entries: [
          { studentId: cseStuId, status: 'ABSENT' },
          { studentId: cseStu2Id, status: 'PRESENT' },
        ],
        finalize: false,
      });
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.data.status).toBe('SUBMITTED');

    const hodNotifs = await Notification.find({ recipientUserId: cseHodUserId, title: /Pending HOD Verification/i });
    expect(hodNotifs.length).toBeGreaterThan(0);

    // Student & Parent must NOT see unverified attendance
    const stuPre = await request(app).get('/api/v1/attendance/my-records').set('Authorization', `Bearer ${cseStuToken}`);
    expect(stuPre.status).toBe(200);
    expect(stuPre.body.data.records).toHaveLength(0);
  });

  it('enforces HOD-only department verification, supports correction request & faculty resubmission', async () => {
    // Admin cannot call HOD verify endpoint
    const adminVerify = await request(app)
      .post(`/api/v1/attendance/sessions/${sessionId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'APPROVED' });
    expect(adminVerify.status).toBe(403);

    // ECE HOD cannot verify CSE session
    const eceVerify = await request(app)
      .post(`/api/v1/attendance/sessions/${sessionId}/verify`)
      .set('Authorization', `Bearer ${eceHodToken}`)
      .send({ action: 'APPROVED' });
    expect(eceVerify.status).toBe(403);

    // Missing reason for correction request -> 400
    const noReason = await request(app)
      .post(`/api/v1/attendance/sessions/${sessionId}/verify`)
      .set('Authorization', `Bearer ${cseHodToken}`)
      .send({ action: 'CORRECTION_REQUIRED', rejectionReason: '' });
    expect(noReason.status).toBe(400);

    // CSE HOD requests correction with reason
    const corrRes = await request(app)
      .post(`/api/v1/attendance/sessions/${sessionId}/verify`)
      .set('Authorization', `Bearer ${cseHodToken}`)
      .send({ action: 'CORRECTION_REQUIRED', rejectionReason: 'Student 1 was actually present' });
    expect(corrRes.status).toBe(200);
    expect(corrRes.body.data.status).toBe('CORRECTION_REQUIRED');
    expect(corrRes.body.data.rejectionReason).toBe('Student 1 was actually present');

    // Faculty corrects and resubmits
    const resubmitRes = await request(app)
      .post(`/api/v1/attendance/sessions/${sessionId}/submit`)
      .set('Authorization', `Bearer ${cseFacToken}`)
      .send({
        entries: [
          { studentId: cseStuId, status: 'PRESENT' },
          { studentId: cseStu2Id, status: 'PRESENT' },
        ],
        finalize: false,
      });
    expect(resubmitRes.status).toBe(200);
    expect(resubmitRes.body.data.status).toBe('SUBMITTED');
  });

  it('allows CSE HOD to approve, blocks silent edits, updates Admin monitoring, and exposes to Student/Parent', async () => {
    const approveRes = await request(app)
      .post(`/api/v1/attendance/sessions/${sessionId}/verify`)
      .set('Authorization', `Bearer ${cseHodToken}`)
      .send({ action: 'APPROVED' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.status).toBe('FINALIZED');
    expect(approveRes.body.data.hodId).toBe(cseHodUserId);

    const dbSess = await AttendanceSession.findById(sessionId);
    expect(dbSess?.verificationHistory.map((h) => h.action)).toEqual([
      'CREATED_DRAFT',
      'SUBMITTED',
      'CORRECTION_REQUIRED',
      'RESUBMITTED',
      'APPROVED',
    ]);

    // Approved records cannot be silently edited
    const editAfterApprove = await request(app)
      .post(`/api/v1/attendance/sessions/${sessionId}/submit`)
      .set('Authorization', `Bearer ${cseFacToken}`)
      .send({ entries: [{ studentId: cseStuId, status: 'ABSENT' }] });
    expect(editAfterApprove.status).toBe(400);

    // Admin monitoring sees approved status and HOD name
    const monRes = await request(app)
      .get('/api/v1/attendance/monitoring')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(monRes.status).toBe(200);
    expect(monRes.body.data.summary.approved).toBe(1);
    expect(monRes.body.data.summary.pendingVerification).toBe(0);
    expect(monRes.body.data.sessions[0].hodId.fullName).toBe('CSE HOD');

    // Student & Parent see approved attendance + subject-wise percentage
    const stuRes = await request(app).get('/api/v1/attendance/my-records').set('Authorization', `Bearer ${cseStuToken}`);
    expect(stuRes.status).toBe(200);
    expect(stuRes.body.data.records).toHaveLength(1);
    expect(stuRes.body.data.summary.overall.percentage).toBe(100);
    expect(stuRes.body.data.summary.subjectWise[0].subjectCode).toBe('CS201');
    expect(stuRes.body.data.summary.subjectWise[0].recovery.currentPercentage).toBe(100);

    const parRes = await request(app).get('/api/v1/attendance/my-records').set('Authorization', `Bearer ${cseParToken}`);
    expect(parRes.status).toBe(200);
    expect(parRes.body.data.records).toHaveLength(1);

    // ECE Student does not see CSE attendance
    const eceStuRes = await request(app).get('/api/v1/attendance/my-records').set('Authorization', `Bearer ${eceStuToken}`);
    expect(eceStuRes.status).toBe(200);
    expect(eceStuRes.body.data.records).toHaveLength(0);
  });
});
