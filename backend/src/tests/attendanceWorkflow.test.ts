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
const TEST_DB_URI = 'mongodb://127.0.0.1:27017/campus_sync_ai_test_att';

let adminToken = '';
let facultyToken = '';
let otherFacultyToken = '';
let studentToken = '';
let parentToken = '';

let instId = '';
let deptId = '';
let yearId = '';
let semId = '';
let secId = '';
let subId = '';
let student1Id = '';
let student2Id = '';
let facultyId = '';
let adminUserId = '';
let facultyUserId = '';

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
    name: 'Attendance Test Inst',
    code: 'ATI',
    email: 'ati@edu.test',
    phone: '+91 9876543210',
    address: '1 Rd',
    city: 'Chennai',
    state: 'TN',
    country: 'India',
  });
  instId = inst._id.toString();

  const dept = await Department.create({ institutionId: inst._id, name: 'CSE', code: 'CSE' });
  deptId = dept._id.toString();

  const prog = await Programme.create({ institutionId: inst._id, departmentId: dept._id, name: 'B.Tech', code: 'BT', durationYears: 4, totalSemesters: 8, degreeType: 'UG' });
  const year = await AcademicYear.create({ institutionId: inst._id, name: '2025-26', startDate: new Date('2025-06-01'), endDate: new Date('2026-05-31'), isCurrent: true });
  yearId = year._id.toString();

  const sem = await Semester.create({ institutionId: inst._id, academicYearId: year._id, name: 'Sem 1', number: 1, startDate: new Date('2025-06-01'), endDate: new Date('2025-11-30') });
  semId = sem._id.toString();

  const sec = await Section.create({ institutionId: inst._id, departmentId: dept._id, programmeId: prog._id, academicYearId: year._id, semesterId: sem._id, name: 'A' });
  secId = sec._id.toString();

  const sub = await Subject.create({ institutionId: inst._id, departmentId: dept._id, programmeId: prog._id, semesterNumber: 1, name: 'Algorithms', code: 'CS101', credits: 4, subjectType: 'THEORY' });
  subId = sub._id.toString();

  await Period.create({ institutionId: inst._id, name: 'P1', periodNumber: 1, startTime: '09:00', endTime: '09:50' });

  const passwordHash = await bcrypt.hash('Pass1234!', 10);

  const adminUser = await User.create({ institutionId: inst._id, email: 'admin@att.edu', passwordHash, fullName: 'Admin One', role: 'COLLEGE_ADMIN', status: 'active' });
  adminUserId = adminUser._id.toString();

  const facUser = await User.create({ institutionId: inst._id, email: 'fac@att.edu', passwordHash, fullName: 'Assigned Faculty', role: 'FACULTY', status: 'active' });
  facultyUserId = facUser._id.toString();
  const fac = await Faculty.create({ institutionId: inst._id, userId: facUser._id, employeeId: 'FAC1', fullName: 'Assigned Faculty', email: 'fac@att.edu', phone: '+91 9876543210', departmentId: dept._id, designation: 'Professor' });
  facultyId = fac._id.toString();

  await FacultyAssignment.create({ institutionId: inst._id, facultyId: fac._id, departmentId: dept._id, academicYearId: year._id, semesterId: sem._id, sectionId: sec._id, subjectId: sub._id, status: 'active' });

  const otherFacUser = await User.create({ institutionId: inst._id, email: 'otherfac@att.edu', passwordHash, fullName: 'Unassigned Faculty', role: 'FACULTY', status: 'active' });
  await Faculty.create({ institutionId: inst._id, userId: otherFacUser._id, employeeId: 'FAC2', fullName: 'Unassigned Faculty', email: 'otherfac@att.edu', phone: '+91 9876543219', departmentId: dept._id, designation: 'Professor' });

  const stu1User = await User.create({ institutionId: inst._id, email: 'stu1@att.edu', passwordHash, fullName: 'Student Present', role: 'STUDENT', status: 'active' });
  const stu1 = await Student.create({ institutionId: inst._id, userId: stu1User._id, studentIdCode: 'S1', registerNumber: 'S1', rollNumber: 'S1', admissionNumber: 'S1', fullName: 'Student Present', email: 'stu1@att.edu', mobileNumber: '+91 9876543211', departmentId: dept._id, programmeId: prog._id, academicYearId: year._id, semesterId: sem._id, sectionId: sec._id, qrIdToken: 'QR1' });
  student1Id = stu1._id.toString();

  const stu2User = await User.create({ institutionId: inst._id, email: 'stu2@att.edu', passwordHash, fullName: 'Student Absent', role: 'STUDENT', status: 'active' });
  const stu2 = await Student.create({ institutionId: inst._id, userId: stu2User._id, studentIdCode: 'S2', registerNumber: 'S2', rollNumber: 'S2', admissionNumber: 'S2', fullName: 'Student Absent', email: 'stu2@att.edu', mobileNumber: '+91 9876543212', departmentId: dept._id, programmeId: prog._id, academicYearId: year._id, semesterId: sem._id, sectionId: sec._id, qrIdToken: 'QR2' });
  student2Id = stu2._id.toString();

  const parUser = await User.create({ institutionId: inst._id, email: 'par@att.edu', passwordHash, fullName: 'Parent One', role: 'PARENT', status: 'active' });
  const par = await Parent.create({ institutionId: inst._id, userId: parUser._id, fullName: 'Parent One', email: 'par@att.edu', mobileNumber: '+91 9876543214' });
  await ParentStudentLink.create({ institutionId: inst._id, parentId: par._id, studentId: stu1._id, relationship: 'Father' });

  const login = async (email: string) => {
    const res = await request(app).post('/api/v1/auth/login').send({ emailOrId: email, password: 'Pass1234!' });
    return res.body.data.accessToken as string;
  };

  adminToken = await login('admin@att.edu');
  facultyToken = await login('fac@att.edu');
  otherFacultyToken = await login('otherfac@att.edu');
  studentToken = await login('stu1@att.edu');
  parentToken = await login('par@att.edu');
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

describe('End-to-End Attendance Submission, Approval & Visibility Workflow', () => {
  let sessionId = '';
  const testDate = '2026-03-10';

  it('prevents unassigned faculty from starting attendance for an unassigned class', async () => {
    const res = await request(app)
      .post('/api/v1/attendance/sessions')
      .set('Authorization', `Bearer ${otherFacultyToken}`)
      .send({
        departmentId: deptId,
        academicYearId: yearId,
        semesterId: semId,
        sectionId: secId,
        subjectId: subId,
        date: testDate,
        periodNumber: 1,
      });
    expect(res.status).toBe(403);
  });

  it('allows assigned faculty to start, mark, and submit attendance as Pending (SUBMITTED), and blocks faculty self-approval', async () => {
    const startRes = await request(app)
      .post('/api/v1/attendance/sessions')
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({
        departmentId: deptId,
        academicYearId: yearId,
        semesterId: semId,
        sectionId: secId,
        subjectId: subId,
        date: testDate,
        periodNumber: 1,
      });
    expect(startRes.status).toBe(201);
    sessionId = startRes.body.data.session._id;

    // Duplicate prevention for same class, subject, date, and period
    const dupRes = await request(app)
      .post('/api/v1/attendance/sessions')
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({
        departmentId: deptId,
        academicYearId: yearId,
        semesterId: semId,
        sectionId: secId,
        subjectId: subId,
        date: testDate,
        periodNumber: 1,
      });
    expect(dupRes.status).toBe(409);

    // Faculty cannot finalize directly
    const selfApprove = await request(app)
      .post(`/api/v1/attendance/sessions/${sessionId}/submit`)
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({
        entries: [
          { studentId: student1Id, status: 'PRESENT' },
          { studentId: student2Id, status: 'ABSENT' },
        ],
        finalize: true,
      });
    expect(selfApprove.status).toBe(403);

    // Faculty submits for Admin approval
    const submitRes = await request(app)
      .post(`/api/v1/attendance/sessions/${sessionId}/submit`)
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({
        entries: [
          { studentId: student1Id, status: 'PRESENT' },
          { studentId: student2Id, status: 'ABSENT' },
        ],
        finalize: false,
      });
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.data.status).toBe('SUBMITTED');
    expect(submitRes.body.data.facultyId).toBe(facultyId);
    expect(submitRes.body.data.submittedBy).toBe(facultyUserId);
  });

  it('hides unapproved (SUBMITTED) records from Student, Parent, and AI Analytics until Admin approves', async () => {
    const stuBefore = await request(app)
      .get('/api/v1/attendance/my-records')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(stuBefore.status).toBe(200);
    expect(stuBefore.body.data.records.length).toBe(0);

    const parBefore = await request(app)
      .get('/api/v1/attendance/my-records')
      .set('Authorization', `Bearer ${parentToken}`);
    expect(parBefore.status).toBe(200);
    expect(parBefore.body.data.records.length).toBe(0);

    const aiBefore = await request(app)
      .get('/api/v1/ai/my-insights')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(aiBefore.status).toBe(200);
    expect(aiBefore.body.data.hasData).toBe(false);
  });

  it('allows Admin to approve submitted attendance, recording finalizedBy, and exposes approved records to Student, Parent, and AI Analytics', async () => {
    const approveRes = await request(app)
      .post(`/api/v1/attendance/sessions/${sessionId}/finalize`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.status).toBe('FINALIZED');
    expect(approveRes.body.data.finalizedBy).toBe(adminUserId);

    // Verify DB record
    const dbSess = await AttendanceSession.findById(sessionId).lean();
    expect(dbSess?.status).toBe('FINALIZED');
    expect(dbSess?.submittedBy?.toString()).toBe(facultyUserId);
    expect(dbSess?.finalizedBy?.toString()).toBe(adminUserId);

    const dbRecs = await AttendanceRecord.find({ sessionId }).lean();
    expect(dbRecs.length).toBe(2);

    // Student sees approved record
    const stuAfter = await request(app)
      .get('/api/v1/attendance/my-records')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(stuAfter.status).toBe(200);
    expect(stuAfter.body.data.records.length).toBe(1);
    expect(stuAfter.body.data.records[0].status).toBe('PRESENT');
    expect(stuAfter.body.data.records[0].approvalStatus).toBe('APPROVED');
    expect(stuAfter.body.data.summary.overall.percentage).toBe(100);

    // Linked Parent sees approved record, blocked from unlinked student
    const parAfter = await request(app)
      .get('/api/v1/attendance/my-records')
      .set('Authorization', `Bearer ${parentToken}`);
    expect(parAfter.status).toBe(200);
    expect(parAfter.body.data.records.length).toBe(1);
    expect(parAfter.body.data.records[0].status).toBe('PRESENT');

    const parDenied = await request(app)
      .get(`/api/v1/attendance/student-summary/${student2Id}`)
      .set('Authorization', `Bearer ${parentToken}`);
    expect(parDenied.status).toBe(403);

    // AI Analytics now sees approved attendance record
    const aiAfter = await request(app)
      .get('/api/v1/ai/my-insights')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(aiAfter.status).toBe(200);
    expect(aiAfter.body.data.hasData).toBe(true);
    expect(aiAfter.body.data.deterministicSummary.overall.totalConducted).toBe(1);
    expect(aiAfter.body.data.deterministicSummary.overall.percentage).toBe(100);
  });
});
