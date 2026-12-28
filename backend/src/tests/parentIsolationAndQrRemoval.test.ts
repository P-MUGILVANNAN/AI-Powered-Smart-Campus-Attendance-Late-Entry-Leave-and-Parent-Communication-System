import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { createApp } from '../app';
import {
  AcademicYear,
  AttendanceRecord,
  AttendanceSession,
  Department,
  Faculty,
  FacultyAssignment,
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
const TEST_DB_URI = 'mongodb://127.0.0.1:27017/campus_sync_ai_test_parent';

let adminToken = '';
let facultyToken = '';
let parent1Token = '';
let parent2Token = '';
let parent3Token = '';
let student1Id = '';
let student2Id = '';
let section1Id = '';
let section2Id = '';
let deptId = '';
let yearId = '';
let semId = '';
let subId = '';

beforeAll(async () => {
  await mongoose.connect(TEST_DB_URI);
  await mongoose.connection.dropDatabase();

  await Role.create([
    { name: 'COLLEGE_ADMIN', displayName: 'College Admin', description: 'Admin', permissions: ['*'] },
    { name: 'FACULTY', displayName: 'Faculty', description: 'Faculty', permissions: ['attendance.mark'] },
    { name: 'STUDENT', displayName: 'Student', description: 'Student', permissions: ['self.read'] },
    { name: 'PARENT', displayName: 'Parent', description: 'Parent', permissions: ['child.read'] },
  ]);

  const inst = await Institution.create({
    name: 'Parent Isolation Inst',
    code: 'PII',
    email: 'pii@edu.test',
    phone: '+91 9876543210',
    address: '1 Rd',
    city: 'Chennai',
    state: 'TN',
    country: 'India',
  });

  const dept = await Department.create({ institutionId: inst._id, name: 'CSE', code: 'CSE' });
  deptId = dept._id.toString();
  const prog = await Programme.create({ institutionId: inst._id, departmentId: dept._id, name: 'B.Tech', code: 'BT', durationYears: 4, totalSemesters: 8, degreeType: 'UG' });
  const year = await AcademicYear.create({ institutionId: inst._id, name: '2025-26', startDate: new Date('2025-06-01'), endDate: new Date('2026-05-31'), isCurrent: true });
  yearId = year._id.toString();
  const sem = await Semester.create({ institutionId: inst._id, academicYearId: year._id, name: 'Sem 1', number: 1, startDate: new Date('2025-06-01'), endDate: new Date('2025-11-30') });
  semId = sem._id.toString();

  const sec1 = await Section.create({ institutionId: inst._id, departmentId: dept._id, programmeId: prog._id, academicYearId: year._id, semesterId: sem._id, name: 'A' });
  const sec2 = await Section.create({ institutionId: inst._id, departmentId: dept._id, programmeId: prog._id, academicYearId: year._id, semesterId: sem._id, name: 'B' });
  section1Id = sec1._id.toString();
  section2Id = sec2._id.toString();

  const sub = await Subject.create({ institutionId: inst._id, departmentId: dept._id, programmeId: prog._id, semesterNumber: 1, name: 'Algorithms', code: 'CS101', credits: 4, subjectType: 'THEORY' });
  subId = sub._id.toString();
  const per = await Period.create({ institutionId: inst._id, name: 'P1', periodNumber: 1, startTime: '09:00', endTime: '09:50' });

  const passwordHash = await bcrypt.hash('Pass1234!', 10);
  const adminUser = await User.create({ institutionId: inst._id, email: 'admin@pii.edu', passwordHash, fullName: 'Admin', role: 'COLLEGE_ADMIN', status: 'active' });

  const facUser = await User.create({ institutionId: inst._id, email: 'fac@pii.edu', passwordHash, fullName: 'Faculty', role: 'FACULTY', status: 'active' });
  const fac = await Faculty.create({ institutionId: inst._id, userId: facUser._id, employeeId: 'FAC1', fullName: 'Faculty', email: 'fac@pii.edu', phone: '+91 9876543210', departmentId: dept._id, designation: 'Prof' });
  await FacultyAssignment.create({ institutionId: inst._id, facultyId: fac._id, departmentId: dept._id, academicYearId: year._id, semesterId: sem._id, sectionId: sec1._id, subjectId: sub._id, status: 'active' });

  const stu1User = await User.create({ institutionId: inst._id, email: 'stu1@pii.edu', passwordHash, fullName: 'Student A', role: 'STUDENT', status: 'active' });
  const stu1 = await Student.create({ institutionId: inst._id, userId: stu1User._id, studentIdCode: 'SA1', registerNumber: 'SA1', rollNumber: 'SA1', admissionNumber: 'SA1', fullName: 'Student A', email: 'stu1@pii.edu', mobileNumber: '+91 9876543211', departmentId: dept._id, programmeId: prog._id, academicYearId: year._id, semesterId: sem._id, sectionId: sec1._id, qrIdToken: 'QR1' });
  student1Id = stu1._id.toString();

  const stu2User = await User.create({ institutionId: inst._id, email: 'stu2@pii.edu', passwordHash, fullName: 'Student B', role: 'STUDENT', status: 'active' });
  const stu2 = await Student.create({ institutionId: inst._id, userId: stu2User._id, studentIdCode: 'SB1', registerNumber: 'SB1', rollNumber: 'SB1', admissionNumber: 'SB1', fullName: 'Student B', email: 'stu2@pii.edu', mobileNumber: '+91 9876543212', departmentId: dept._id, programmeId: prog._id, academicYearId: year._id, semesterId: sem._id, sectionId: sec2._id, qrIdToken: 'QR2' });
  student2Id = stu2._id.toString();

  // Parent 1 -> Student A, Parent 2 -> Student B, Parent 3 -> No linked student
  const p1User = await User.create({ institutionId: inst._id, email: 'p1@pii.edu', passwordHash, fullName: 'Parent 1', role: 'PARENT', status: 'active' });
  const p1 = await Parent.create({ institutionId: inst._id, userId: p1User._id, fullName: 'Parent 1', email: 'p1@pii.edu', mobileNumber: '+91 9876500001' });
  await ParentStudentLink.create({ institutionId: inst._id, parentId: p1._id, studentId: stu1._id, relationship: 'Father' });

  const p2User = await User.create({ institutionId: inst._id, email: 'p2@pii.edu', passwordHash, fullName: 'Parent 2', role: 'PARENT', status: 'active' });
  const p2 = await Parent.create({ institutionId: inst._id, userId: p2User._id, fullName: 'Parent 2', email: 'p2@pii.edu', mobileNumber: '+91 9876500002' });
  await ParentStudentLink.create({ institutionId: inst._id, parentId: p2._id, studentId: stu2._id, relationship: 'Mother' });

  const p3User = await User.create({ institutionId: inst._id, email: 'p3@pii.edu', passwordHash, fullName: 'Parent 3', role: 'PARENT', status: 'active' });
  await Parent.create({ institutionId: inst._id, userId: p3User._id, fullName: 'Parent 3', email: 'p3@pii.edu', mobileNumber: '+91 9876500003' });

  // Timetables for Sec A and Sec B
  await Timetable.create({ institutionId: inst._id, departmentId: dept._id, academicYearId: year._id, semesterId: sem._id, sectionId: sec1._id, dayOfWeek: 'MON', periodId: per._id, periodNumber: 1, startTime: '09:00', endTime: '09:50', subjectId: sub._id, facultyId: fac._id });
  await Timetable.create({ institutionId: inst._id, departmentId: dept._id, academicYearId: year._id, semesterId: sem._id, sectionId: sec2._id, dayOfWeek: 'TUE', periodId: per._id, periodNumber: 2, startTime: '10:00', endTime: '10:50', subjectId: sub._id, facultyId: fac._id });

  // Late entries & leaves for Student A and Student B
  await LateEntry.create({ institutionId: inst._id, studentId: stu1._id, registerNumber: 'SA1', departmentId: dept._id, semesterId: sem._id, sectionId: sec1._id, date: new Date('2026-04-01'), dateString: '2026-04-01', actualArrivalTime: new Date('2026-04-01T09:15:00Z'), expectedArrivalTime: new Date('2026-04-01T09:00:00Z'), lateDurationMinutes: 15, reason: 'Traffic', recordedByUserId: adminUser._id });
  await LateEntry.create({ institutionId: inst._id, studentId: stu2._id, registerNumber: 'SB1', departmentId: dept._id, semesterId: sem._id, sectionId: sec2._id, date: new Date('2026-04-01'), dateString: '2026-04-01', actualArrivalTime: new Date('2026-04-01T09:20:00Z'), expectedArrivalTime: new Date('2026-04-01T09:00:00Z'), lateDurationMinutes: 20, reason: 'Other', recordedByUserId: adminUser._id });

  const lt = await LeaveType.create({ institutionId: inst._id, name: 'Medical', code: 'MED' });
  await LeaveApplication.create({ institutionId: inst._id, studentId: stu1._id, departmentId: dept._id, semesterId: sem._id, sectionId: sec1._id, leaveTypeId: lt._id, leaveTypeName: 'Medical', fromDate: new Date('2026-04-02'), toDate: new Date('2026-04-02'), totalDays: 1, reason: 'Fever A' });
  await LeaveApplication.create({ institutionId: inst._id, studentId: stu2._id, departmentId: dept._id, semesterId: sem._id, sectionId: sec2._id, leaveTypeId: lt._id, leaveTypeName: 'Medical', fromDate: new Date('2026-04-02'), toDate: new Date('2026-04-02'), totalDays: 1, reason: 'Fever B' });

  const login = async (email: string) => {
    const res = await request(app).post('/api/v1/auth/login').send({ emailOrId: email, password: 'Pass1234!' });
    return res.body.data.accessToken as string;
  };

  adminToken = await login('admin@pii.edu');
  facultyToken = await login('fac@pii.edu');
  parent1Token = await login('p1@pii.edu');
  parent2Token = await login('p2@pii.edu');
  parent3Token = await login('p3@pii.edu');
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

describe('QR Scanner Removal, Manual Attendance & Strict Parent Isolation', () => {
  it('disables QR attendance endpoints (404) while keeping manual attendance working', async () => {
    const qrRes = await request(app)
      .post('/api/v1/qr-attendance/scan')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ sessionId: 'x', token: 'y' });
    expect(qrRes.status).toBe(404);

    // Manual attendance still works
    const startRes = await request(app)
      .post('/api/v1/attendance/sessions')
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({ departmentId: deptId, academicYearId: yearId, semesterId: semId, sectionId: section1Id, subjectId: subId, date: '2026-04-05', periodNumber: 1, method: 'MANUAL' });
    expect(startRes.status).toBe(201);
    const sessId = startRes.body.data.session._id;

    const subRes = await request(app)
      .post(`/api/v1/attendance/sessions/${sessId}/submit`)
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({ entries: [{ studentId: student1Id, status: 'PRESENT' }], finalize: false });
    expect(subRes.status).toBe(200);

    const appRes = await request(app)
      .post(`/api/v1/attendance/sessions/${sessId}/finalize`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(appRes.status).toBe(200);
  });

  it('isolates Parent 1 to Student A and Parent 2 to Student B across all endpoints', async () => {
    // Parent 1 sees only Student A
    const p1Dash = await request(app).get('/api/v1/dashboard').set('Authorization', `Bearer ${parent1Token}`);
    expect(p1Dash.status).toBe(200);
    expect(p1Dash.body.data.children.length).toBe(1);
    expect(p1Dash.body.data.selectedChildData.child._id).toBe(student1Id);

    const p1StuOk = await request(app).get(`/api/v1/students/${student1Id}`).set('Authorization', `Bearer ${parent1Token}`);
    expect(p1StuOk.status).toBe(200);

    // Parent 1 blocked from Student B across every endpoint
    const p1DashB = await request(app).get(`/api/v1/dashboard?studentId=${student2Id}`).set('Authorization', `Bearer ${parent1Token}`);
    expect(p1DashB.status).toBe(403);

    const p1StuB = await request(app).get(`/api/v1/students/${student2Id}`).set('Authorization', `Bearer ${parent1Token}`);
    expect(p1StuB.status).toBe(403);

    const p1AttB = await request(app).get(`/api/v1/attendance/my-records?studentId=${student2Id}`).set('Authorization', `Bearer ${parent1Token}`);
    expect(p1AttB.status).toBe(403);

    const p1TtB = await request(app).get(`/api/v1/timetables?sectionId=${section2Id}`).set('Authorization', `Bearer ${parent1Token}`);
    expect(p1TtB.status).toBe(403);

    const p1Late = await request(app).get('/api/v1/late-entries').set('Authorization', `Bearer ${parent1Token}`);
    expect(p1Late.status).toBe(200);
    expect(p1Late.body.data.every((l: any) => l.studentId?._id === student1Id)).toBe(true);

    const p1LateB = await request(app).get(`/api/v1/late-entries?studentId=${student2Id}`).set('Authorization', `Bearer ${parent1Token}`);
    expect(p1LateB.status).toBe(403);

    const p1Leaves = await request(app).get('/api/v1/leaves').set('Authorization', `Bearer ${parent1Token}`);
    expect(p1Leaves.status).toBe(200);
    expect(p1Leaves.body.data.every((l: any) => l.studentId?._id === student1Id)).toBe(true);

    const p1LeaveB = await request(app).get(`/api/v1/leaves?studentId=${student2Id}`).set('Authorization', `Bearer ${parent1Token}`);
    expect(p1LeaveB.status).toBe(403);

    const p1AiB = await request(app).get(`/api/v1/ai/my-insights?studentId=${student2Id}`).set('Authorization', `Bearer ${parent1Token}`);
    expect(p1AiB.status).toBe(403);

    // Parent 2 sees only Student B, blocked from Student A
    const p2StuB = await request(app).get(`/api/v1/students/${student2Id}`).set('Authorization', `Bearer ${parent2Token}`);
    expect(p2StuB.status).toBe(200);
    const p2StuA = await request(app).get(`/api/v1/students/${student1Id}`).set('Authorization', `Bearer ${parent2Token}`);
    expect(p2StuA.status).toBe(403);

    // Parent cannot list all students, view reports, or link students
    expect((await request(app).get('/api/v1/students').set('Authorization', `Bearer ${parent1Token}`)).status).toBe(403);
    expect((await request(app).get('/api/v1/reports/attendance').set('Authorization', `Bearer ${parent1Token}`)).status).toBe(403);
    expect((await request(app).post('/api/v1/parents/link-student').set('Authorization', `Bearer ${parent1Token}`).send({ parentId: 'x', studentId: student2Id })).status).toBe(403);
  });

  it('returns clear message when a parent has no linked student', async () => {
    const res = await request(app).get('/api/v1/dashboard').set('Authorization', `Bearer ${parent3Token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.children.length).toBe(0);
    expect(res.body.data.message).toBe('No student is linked to your account. Please contact the administrator.');
  });
});
