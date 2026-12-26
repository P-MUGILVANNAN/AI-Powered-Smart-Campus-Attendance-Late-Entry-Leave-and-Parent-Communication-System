import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { createApp } from '../app';
import {
  AcademicYear,
  ClassAdvisorAssignment,
  CounsellingRecord,
  Department,
  EarlyExit,
  Faculty,
  GatePass,
  Institution,
  LateEntry,
  LeaveApplication,
  LeaveType,
  Parent,
  ParentStudentLink,
  Period,
  Programme,
  Role,
  Section,
  Semester,
  Student,
  Subject,
  Timetable,
  User,
} from '../models';

const app = createApp();
const TEST_DB_URI = 'mongodb://127.0.0.1:27017/campus_sync_ai_test_dept';

let adminToken = '';
let cseHodToken = '';
let eceHodToken = '';
let cseAdvisorToken = '';
let securityToken = '';
let unassignedFacToken = '';
let parentToken = '';

let cseDeptId = '';
let eceDeptId = '';
let cseStuAId = '';
let cseStuBId = '';
let eceStuId = '';
let eceGatePassId = '';
let eceParentId = '';

beforeAll(async () => {
  await mongoose.connect(TEST_DB_URI);
  await mongoose.connection.dropDatabase();

  await Role.create([
    { name: 'COLLEGE_ADMIN', displayName: 'College Admin', description: 'Admin', permissions: ['*'] },
    { name: 'HOD', displayName: 'HOD', description: 'HOD', permissions: ['*'] },
    { name: 'CLASS_ADVISOR', displayName: 'Class Advisor', description: 'Advisor', permissions: ['*'] },
    { name: 'FACULTY', displayName: 'Faculty', description: 'Faculty', permissions: ['*'] },
    { name: 'SECURITY', displayName: 'Security', description: 'Security', permissions: ['*'] },
    { name: 'STUDENT', displayName: 'Student', description: 'Student', permissions: ['self.read'] },
    { name: 'PARENT', displayName: 'Parent', description: 'Parent', permissions: ['child.read'] },
  ]);

  const inst = await Institution.create({
    name: 'Dept Isolation Inst',
    code: 'DII',
    email: 'dii@edu.test',
    phone: '+91 9876543210',
    address: '1 Rd',
    city: 'Chennai',
    state: 'TN',
    country: 'India',
  });

  const cseDept = await Department.create({ institutionId: inst._id, name: 'CSE', code: 'CSE' });
  const eceDept = await Department.create({ institutionId: inst._id, name: 'ECE', code: 'ECE' });
  cseDeptId = cseDept._id.toString();
  eceDeptId = eceDept._id.toString();

  const cseProg = await Programme.create({ institutionId: inst._id, departmentId: cseDept._id, name: 'B.Tech CSE', code: 'BTCSE', durationYears: 4, totalSemesters: 8, degreeType: 'UG' });
  const eceProg = await Programme.create({ institutionId: inst._id, departmentId: eceDept._id, name: 'B.Tech ECE', code: 'BTECE', durationYears: 4, totalSemesters: 8, degreeType: 'UG' });
  const year = await AcademicYear.create({ institutionId: inst._id, name: '2025-26', startDate: new Date('2025-06-01'), endDate: new Date('2026-05-31'), isCurrent: true });
  const sem = await Semester.create({ institutionId: inst._id, academicYearId: year._id, name: 'Sem 1', number: 1, startDate: new Date('2025-06-01'), endDate: new Date('2025-11-30') });

  const cseSecA = await Section.create({ institutionId: inst._id, departmentId: cseDept._id, programmeId: cseProg._id, academicYearId: year._id, semesterId: sem._id, name: 'A' });
  const cseSecB = await Section.create({ institutionId: inst._id, departmentId: cseDept._id, programmeId: cseProg._id, academicYearId: year._id, semesterId: sem._id, name: 'B' });
  const eceSecA = await Section.create({ institutionId: inst._id, departmentId: eceDept._id, programmeId: eceProg._id, academicYearId: year._id, semesterId: sem._id, name: 'A' });

  const passwordHash = await bcrypt.hash('Pass1234!', 10);

  const adminUser = await User.create({ institutionId: inst._id, email: 'admin@dii.edu', passwordHash, fullName: 'Admin', role: 'COLLEGE_ADMIN', status: 'active' });

  const cseHodUser = await User.create({ institutionId: inst._id, email: 'csehod@dii.edu', passwordHash, fullName: 'CSE HOD', role: 'HOD', status: 'active' });
  await Faculty.create({ institutionId: inst._id, userId: cseHodUser._id, employeeId: 'HODCSE', fullName: 'CSE HOD', email: 'csehod@dii.edu', phone: '+91 9876500001', departmentId: cseDept._id, designation: 'HOD', isHod: true });

  const eceHodUser = await User.create({ institutionId: inst._id, email: 'ecehod@dii.edu', passwordHash, fullName: 'ECE HOD', role: 'HOD', status: 'active' });
  await Faculty.create({ institutionId: inst._id, userId: eceHodUser._id, employeeId: 'HODECE', fullName: 'ECE HOD', email: 'ecehod@dii.edu', phone: '+91 9876500002', departmentId: eceDept._id, designation: 'HOD', isHod: true });

  const cseAdvUser = await User.create({ institutionId: inst._id, email: 'cseadv@dii.edu', passwordHash, fullName: 'CSE Advisor', role: 'CLASS_ADVISOR', status: 'active' });
  const cseAdvFac = await Faculty.create({ institutionId: inst._id, userId: cseAdvUser._id, employeeId: 'ADVCSE', fullName: 'CSE Advisor', email: 'cseadv@dii.edu', phone: '+91 9876500003', departmentId: cseDept._id, designation: 'Advisor', isClassAdvisor: true });
  await ClassAdvisorAssignment.create({ institutionId: inst._id, facultyId: cseAdvFac._id, departmentId: cseDept._id, academicYearId: year._id, semesterId: sem._id, sectionId: cseSecA._id, status: 'active' });

  // Unassigned Faculty (no Faculty profile / no department)
  await User.create({ institutionId: inst._id, email: 'nodept@dii.edu', passwordHash, fullName: 'No Dept Fac', role: 'FACULTY', status: 'active' });
  await User.create({ institutionId: inst._id, email: 'sec@dii.edu', passwordHash, fullName: 'Security', role: 'SECURITY', status: 'active' });

  const stuAUser = await User.create({ institutionId: inst._id, email: 'stua@dii.edu', passwordHash, fullName: 'CSE Student A', role: 'STUDENT', status: 'active' });
  const stuA = await Student.create({ institutionId: inst._id, userId: stuAUser._id, studentIdCode: 'CSEA1', registerNumber: 'CSEA1', rollNumber: 'CSEA1', admissionNumber: 'CSEA1', fullName: 'CSE Student A', email: 'stua@dii.edu', mobileNumber: '+91 9876500011', departmentId: cseDept._id, programmeId: cseProg._id, academicYearId: year._id, semesterId: sem._id, sectionId: cseSecA._id, qrIdToken: 'QRA' });
  cseStuAId = stuA._id.toString();

  const stuBUser = await User.create({ institutionId: inst._id, email: 'stub@dii.edu', passwordHash, fullName: 'CSE Student B', role: 'STUDENT', status: 'active' });
  const stuB = await Student.create({ institutionId: inst._id, userId: stuBUser._id, studentIdCode: 'CSEB1', registerNumber: 'CSEB1', rollNumber: 'CSEB1', admissionNumber: 'CSEB1', fullName: 'CSE Student B', email: 'stub@dii.edu', mobileNumber: '+91 9876500012', departmentId: cseDept._id, programmeId: cseProg._id, academicYearId: year._id, semesterId: sem._id, sectionId: cseSecB._id, qrIdToken: 'QRB' });
  cseStuBId = stuB._id.toString();

  const stuEceUser = await User.create({ institutionId: inst._id, email: 'stuece@dii.edu', passwordHash, fullName: 'ECE Student', role: 'STUDENT', status: 'active' });
  const stuEce = await Student.create({ institutionId: inst._id, userId: stuEceUser._id, studentIdCode: 'ECEA1', registerNumber: 'ECEA1', rollNumber: 'ECEA1', admissionNumber: 'ECEA1', fullName: 'ECE Student', email: 'stuece@dii.edu', mobileNumber: '+91 9876500013', departmentId: eceDept._id, programmeId: eceProg._id, academicYearId: year._id, semesterId: sem._id, sectionId: eceSecA._id, qrIdToken: 'QRE' });
  eceStuId = stuEce._id.toString();

  const parUser = await User.create({ institutionId: inst._id, email: 'par@dii.edu', passwordHash, fullName: 'Parent A', role: 'PARENT', status: 'active' });
  const par = await Parent.create({ institutionId: inst._id, userId: parUser._id, fullName: 'Parent A', email: 'par@dii.edu', mobileNumber: '+91 9876500020' });
  await ParentStudentLink.create({ institutionId: inst._id, parentId: par._id, studentId: stuA._id, relationship: 'Father' });

  await LateEntry.create({ institutionId: inst._id, studentId: stuA._id, registerNumber: 'CSEA1', departmentId: cseDept._id, semesterId: sem._id, sectionId: cseSecA._id, date: new Date('2026-04-01'), dateString: '2026-04-01', actualArrivalTime: new Date('2026-04-01T09:15:00Z'), expectedArrivalTime: new Date('2026-04-01T09:00:00Z'), lateDurationMinutes: 15, reason: 'Traffic', recordedByUserId: adminUser._id });
  await LateEntry.create({ institutionId: inst._id, studentId: stuEce._id, registerNumber: 'ECEA1', departmentId: eceDept._id, semesterId: sem._id, sectionId: eceSecA._id, date: new Date('2026-04-01'), dateString: '2026-04-01', actualArrivalTime: new Date('2026-04-01T09:20:00Z'), expectedArrivalTime: new Date('2026-04-01T09:00:00Z'), lateDurationMinutes: 20, reason: 'Other', recordedByUserId: adminUser._id });

  const lt = await LeaveType.create({ institutionId: inst._id, name: 'Medical', code: 'MED' });
  await LeaveApplication.create({ institutionId: inst._id, studentId: stuA._id, departmentId: cseDept._id, semesterId: sem._id, sectionId: cseSecA._id, leaveTypeId: lt._id, leaveTypeName: 'Medical', fromDate: new Date('2026-04-02'), toDate: new Date('2026-04-02'), totalDays: 1, reason: 'Fever CSE' });
  await LeaveApplication.create({ institutionId: inst._id, studentId: stuEce._id, departmentId: eceDept._id, semesterId: sem._id, sectionId: eceSecA._id, leaveTypeId: lt._id, leaveTypeName: 'Medical', fromDate: new Date('2026-04-02'), toDate: new Date('2026-04-02'), totalDays: 1, reason: 'Fever ECE' });

  // ECE Parent, Gate Passes, Early Exits, Counselling
  const eceParUser = await User.create({ institutionId: inst._id, email: 'parece@dii.edu', passwordHash, fullName: 'Parent ECE', role: 'PARENT', status: 'active' });
  const ecePar = await Parent.create({ institutionId: inst._id, userId: eceParUser._id, fullName: 'Parent ECE', email: 'parece@dii.edu', mobileNumber: '+91 9876500021' });
  eceParentId = ecePar._id.toString();
  await ParentStudentLink.create({ institutionId: inst._id, parentId: ecePar._id, studentId: stuEce._id, relationship: 'Mother' });

  await GatePass.create({ institutionId: inst._id, studentId: stuA._id, departmentId: cseDept._id, sectionId: cseSecA._id, date: new Date('2026-04-03'), dateString: '2026-04-03', requestedExitTime: '14:00', reason: 'CSE Clinic', status: 'PENDING_ADVISOR', passCode: 'GP-CSEA', qrToken: 'QGP1', expiresAt: new Date('2026-04-03T23:59:59Z') });
  const gpEce = await GatePass.create({ institutionId: inst._id, studentId: stuEce._id, departmentId: eceDept._id, sectionId: eceSecA._id, date: new Date('2026-04-03'), dateString: '2026-04-03', requestedExitTime: '14:00', reason: 'ECE Home', status: 'APPROVED', passCode: 'GP-ECEA', qrToken: 'QGP2', expiresAt: new Date('2026-04-03T23:59:59Z') });
  eceGatePassId = gpEce._id.toString();

  await EarlyExit.create({ institutionId: inst._id, studentId: stuA._id, departmentId: cseDept._id, sectionId: cseSecA._id, gatePassId: gpEce._id, date: new Date('2026-04-03'), dateString: '2026-04-03', exitTime: new Date('2026-04-03T14:05:00Z'), reason: 'CSE Clinic', recordedByUserId: adminUser._id });
  await EarlyExit.create({ institutionId: inst._id, studentId: stuEce._id, departmentId: eceDept._id, sectionId: eceSecA._id, gatePassId: gpEce._id, date: new Date('2026-04-03'), dateString: '2026-04-03', exitTime: new Date('2026-04-03T14:10:00Z'), reason: 'ECE Home', recordedByUserId: adminUser._id });

  await CounsellingRecord.create({ institutionId: inst._id, studentId: stuA._id, departmentId: cseDept._id, advisorUserId: cseAdvUser._id, concernCategory: 'ATTENDANCE_SHORTAGE', discussionSummary: 'CSE counselling', actionPlan: 'Attend classes' });
  await CounsellingRecord.create({ institutionId: inst._id, studentId: stuEce._id, departmentId: eceDept._id, advisorUserId: adminUser._id, concernCategory: 'ATTENDANCE_SHORTAGE', discussionSummary: 'ECE counselling', actionPlan: 'Attend classes' });

  const login = async (email: string) => {
    const res = await request(app).post('/api/v1/auth/login').send({ emailOrId: email, password: 'Pass1234!' });
    return res.body.data.accessToken as string;
  };

  adminToken = await login('admin@dii.edu');
  cseHodToken = await login('csehod@dii.edu');
  eceHodToken = await login('ecehod@dii.edu');
  cseAdvisorToken = await login('cseadv@dii.edu');
  securityToken = await login('sec@dii.edu');
  unassignedFacToken = await login('nodept@dii.edu');
  parentToken = await login('par@dii.edu');
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

describe('Department-Based Access Control (CSE vs ECE)', () => {
  it('restricts CSE HOD to CSE students, search, reports, late entries, leaves, AI, and blocks ECE access', async () => {
    // Student list & search
    const cseList = await request(app).get('/api/v1/students').set('Authorization', `Bearer ${cseHodToken}`);
    expect(cseList.status).toBe(200);
    expect(cseList.body.data.every((s: any) => s.departmentId._id === cseDeptId)).toBe(true);
    expect(cseList.body.data.length).toBe(2);

    const searchEce = await request(app).get('/api/v1/students?search=ECEA1').set('Authorization', `Bearer ${cseHodToken}`);
    expect(searchEce.status).toBe(200);
    expect(searchEce.body.data.length).toBe(0);

    // Spoofed departmentId in query is rejected
    const spoofDept = await request(app).get(`/api/v1/students?departmentId=${eceDeptId}`).set('Authorization', `Bearer ${cseHodToken}`);
    expect(spoofDept.status).toBe(403);

    // Direct student profile / details / summary / AI for ECE student -> 403
    expect((await request(app).get(`/api/v1/students/${cseStuAId}`).set('Authorization', `Bearer ${cseHodToken}`)).status).toBe(200);
    expect((await request(app).get(`/api/v1/students/${eceStuId}`).set('Authorization', `Bearer ${cseHodToken}`)).status).toBe(403);
    expect((await request(app).get(`/api/v1/students/${eceStuId}/details`).set('Authorization', `Bearer ${cseHodToken}`)).status).toBe(403);
    expect((await request(app).get(`/api/v1/attendance/student-summary/${eceStuId}`).set('Authorization', `Bearer ${cseHodToken}`)).status).toBe(403);
    expect((await request(app).post(`/api/v1/ai/predict/${eceStuId}`).set('Authorization', `Bearer ${cseHodToken}`)).status).toBe(403);

    // Late entries & leaves scoped to CSE only
    const lateRes = await request(app).get('/api/v1/late-entries').set('Authorization', `Bearer ${cseHodToken}`);
    expect(lateRes.status).toBe(200);
    expect(lateRes.body.data.every((l: any) => l.departmentId._id === cseDeptId)).toBe(true);

    const leaveRes = await request(app).get('/api/v1/leaves').set('Authorization', `Bearer ${cseHodToken}`);
    expect(leaveRes.status).toBe(200);
    expect(leaveRes.body.data.every((l: any) => l.departmentId._id === cseDeptId)).toBe(true);

    // Reports & Export scoped to CSE and reject spoofed ECE departmentId
    const repOk = await request(app).get('/api/v1/reports/daily_late_entry').set('Authorization', `Bearer ${cseHodToken}`);
    expect(repOk.status).toBe(200);
    expect(repOk.body.data.rows.every((r: any) => r['Register No'] === 'CSEA1')).toBe(true);

    const repSpoof = await request(app).get(`/api/v1/reports/daily_late_entry?departmentId=${eceDeptId}`).set('Authorization', `Bearer ${cseHodToken}`);
    expect(repSpoof.status).toBe(403);

    // Dashboard stats scoped to CSE (2 CSE students, not 3 total)
    const dashRes = await request(app).get('/api/v1/dashboard').set('Authorization', `Bearer ${cseHodToken}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.kpis.totalStudents).toBe(2);
  });

  it('restricts ECE HOD to ECE students only', async () => {
    const eceList = await request(app).get('/api/v1/students').set('Authorization', `Bearer ${eceHodToken}`);
    expect(eceList.status).toBe(200);
    expect(eceList.body.data.length).toBe(1);
    expect(eceList.body.data[0].registerNumber).toBe('ECEA1');

    expect((await request(app).get(`/api/v1/students/${cseStuAId}`).set('Authorization', `Bearer ${eceHodToken}`)).status).toBe(403);
  });

  it('preserves class/section restrictions for Class Advisor (CSE-A only, not CSE-B or ECE-A)', async () => {
    const advList = await request(app).get('/api/v1/students').set('Authorization', `Bearer ${cseAdvisorToken}`);
    expect(advList.status).toBe(200);
    expect(advList.body.data.length).toBe(1);
    expect(advList.body.data[0].registerNumber).toBe('CSEA1');

    // Blocked from CSE-B (unassigned section) and ECE-A (other department)
    expect((await request(app).get(`/api/v1/students/${cseStuAId}`).set('Authorization', `Bearer ${cseAdvisorToken}`)).status).toBe(200);
    expect((await request(app).get(`/api/v1/students/${cseStuBId}`).set('Authorization', `Bearer ${cseAdvisorToken}`)).status).toBe(403);
    expect((await request(app).get(`/api/v1/students/${eceStuId}`).set('Authorization', `Bearer ${cseAdvisorToken}`)).status).toBe(403);
  });

  it('isolates Gate Passes, Early Exits, Parent Management, Counselling, and Security gate verification', async () => {
    // CSE Class Advisor sees ONLY CSE-A gate passes and early exits (never ECE)
    const advGp = await request(app).get('/api/v1/gate-passes').set('Authorization', `Bearer ${cseAdvisorToken}`);
    expect(advGp.status).toBe(200);
    expect(advGp.body.data.length).toBe(1);
    expect(advGp.body.data[0].passCode).toBe('GP-CSEA');

    // CSE Class Advisor cannot review ECE gate pass
    const advReviewEce = await request(app)
      .patch(`/api/v1/gate-passes/${eceGatePassId}/review`)
      .set('Authorization', `Bearer ${cseAdvisorToken}`)
      .send({ action: 'REJECTED', rejectionReason: 'Test' });
    expect(advReviewEce.status).toBe(403);

    // CSE Class Advisor sees ONLY CSE-A early exits
    const advEe = await request(app).get('/api/v1/early-exits').set('Authorization', `Bearer ${cseAdvisorToken}`);
    expect(advEe.status).toBe(200);
    expect(advEe.body.data.length).toBe(1);
    expect(advEe.body.data[0].departmentId._id).toBe(cseDeptId);

    // CSE Class Advisor sees ONLY parents linked to CSE-A students (not ECE parent)
    const advParents = await request(app).get('/api/v1/parents').set('Authorization', `Bearer ${cseAdvisorToken}`);
    expect(advParents.status).toBe(200);
    expect(advParents.body.data.length).toBe(1);
    expect(advParents.body.data[0].fullName).toBe('Parent A');

    expect((await request(app).get(`/api/v1/parents/${eceParentId}`).set('Authorization', `Bearer ${cseAdvisorToken}`)).status).toBe(403);

    // CSE Class Advisor sees ONLY CSE-A counselling records and cannot create for ECE student
    const advCoun = await request(app).get('/api/v1/counselling').set('Authorization', `Bearer ${cseAdvisorToken}`);
    expect(advCoun.status).toBe(200);
    expect(advCoun.body.data.length).toBe(1);
    expect(advCoun.body.data[0].departmentId._id).toBe(cseDeptId);

    const advCreateEceCoun = await request(app)
      .post('/api/v1/counselling')
      .set('Authorization', `Bearer ${cseAdvisorToken}`)
      .send({ studentId: eceStuId, concernCategory: 'ATTENDANCE_SHORTAGE', discussionSummary: 'Unauthorized' });
    expect(advCreateEceCoun.status).toBe(403);

    // Security sees only APPROVED/USED/CLOSED gate passes (not PENDING_ADVISOR)
    const secGp = await request(app).get('/api/v1/gate-passes').set('Authorization', `Bearer ${securityToken}`);
    expect(secGp.status).toBe(200);
    expect(secGp.body.data.every((g: any) => ['APPROVED', 'USED', 'CLOSED'].includes(g.status))).toBe(true);
  });

  it('denies access with clear message when a faculty/HOD user has no department assigned', async () => {
    const stuRes = await request(app).get('/api/v1/students').set('Authorization', `Bearer ${unassignedFacToken}`);
    expect(stuRes.status).toBe(403);
    expect(stuRes.body.message).toBe('No department is assigned to your account. Please contact the administrator.');

    const dashRes = await request(app).get('/api/v1/dashboard').set('Authorization', `Bearer ${unassignedFacToken}`);
    expect(dashRes.status).toBe(403);
    expect(dashRes.body.message).toBe('No department is assigned to your account. Please contact the administrator.');
  });

  it('keeps Admin and Parent permissions unchanged', async () => {
    const adminList = await request(app).get('/api/v1/students').set('Authorization', `Bearer ${adminToken}`);
    expect(adminList.status).toBe(200);
    expect(adminList.body.data.length).toBe(3);

    const parOk = await request(app).get(`/api/v1/students/${cseStuAId}`).set('Authorization', `Bearer ${parentToken}`);
    expect(parOk.status).toBe(200);
    const parDenied = await request(app).get(`/api/v1/students/${eceStuId}`).set('Authorization', `Bearer ${parentToken}`);
    expect(parDenied.status).toBe(403);
  });
});
