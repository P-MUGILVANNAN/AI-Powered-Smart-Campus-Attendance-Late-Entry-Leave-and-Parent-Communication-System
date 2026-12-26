import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { createApp } from '../app';
import {
  AcademicYear,
  AttendanceRecord,
  AttendanceSession,
  ClassAdvisorAssignment,
  Department,
  Faculty,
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
const TEST_DB_URI = 'mongodb://127.0.0.1:27017/campus_sync_ai_test_ai';

let adminToken = '';
let advisorToken = '';
let student1Token = '';
let student2Token = '';
let securityToken = '';
let parentToken = '';

let student1Id = '';
let student2Id = '';
let otherInstStudentId = '';

beforeAll(async () => {
  await mongoose.connect(TEST_DB_URI);
  await mongoose.connection.dropDatabase();

  await Role.create([
    { name: 'COLLEGE_ADMIN', displayName: 'College Admin', description: 'Admin', permissions: ['*'] },
    { name: 'CLASS_ADVISOR', displayName: 'Class Advisor', description: 'Advisor', permissions: ['attendance.mark'] },
    { name: 'STUDENT', displayName: 'Student', description: 'Student', permissions: ['self.read'] },
    { name: 'SECURITY', displayName: 'Security', description: 'Security', permissions: ['gate.manage'] },
    { name: 'PARENT', displayName: 'Parent', description: 'Parent', permissions: ['child.read'] },
  ]);

  const inst1 = await Institution.create({
    name: 'AI Test Inst 1',
    code: 'ATI1',
    email: 'ati1@edu.test',
    phone: '+91 9876543210',
    address: '1 Rd',
    city: 'Chennai',
    state: 'TN',
    country: 'India',
  });
  const inst2 = await Institution.create({
    name: 'AI Test Inst 2',
    code: 'ATI2',
    email: 'ati2@edu.test',
    phone: '+91 9876543211',
    address: '2 Rd',
    city: 'Chennai',
    state: 'TN',
    country: 'India',
  });

  const dept1 = await Department.create({ institutionId: inst1._id, name: 'CSE', code: 'CSE' });
  const dept2 = await Department.create({ institutionId: inst2._id, name: 'ECE', code: 'ECE' });

  const prog1 = await Programme.create({ institutionId: inst1._id, departmentId: dept1._id, name: 'B.Tech', code: 'BT', durationYears: 4, totalSemesters: 8, degreeType: 'UG' });
  const prog2 = await Programme.create({ institutionId: inst2._id, departmentId: dept2._id, name: 'B.Tech', code: 'BT2', durationYears: 4, totalSemesters: 8, degreeType: 'UG' });

  const year1 = await AcademicYear.create({ institutionId: inst1._id, name: '2025-26', startDate: new Date('2025-06-01'), endDate: new Date('2026-05-31'), isCurrent: true });
  const year2 = await AcademicYear.create({ institutionId: inst2._id, name: '2025-26', startDate: new Date('2025-06-01'), endDate: new Date('2026-05-31'), isCurrent: true });

  const sem1 = await Semester.create({ institutionId: inst1._id, academicYearId: year1._id, name: 'Sem 1', number: 1, startDate: new Date('2025-06-01'), endDate: new Date('2025-11-30') });
  const sem2 = await Semester.create({ institutionId: inst2._id, academicYearId: year2._id, name: 'Sem 1', number: 1, startDate: new Date('2025-06-01'), endDate: new Date('2025-11-30') });

  const secA = await Section.create({ institutionId: inst1._id, departmentId: dept1._id, programmeId: prog1._id, academicYearId: year1._id, semesterId: sem1._id, name: 'A' });
  const secB = await Section.create({ institutionId: inst1._id, departmentId: dept1._id, programmeId: prog1._id, academicYearId: year1._id, semesterId: sem1._id, name: 'B' });
  const secOther = await Section.create({ institutionId: inst2._id, departmentId: dept2._id, programmeId: prog2._id, academicYearId: year2._id, semesterId: sem2._id, name: 'C' });

  const sub1 = await Subject.create({ institutionId: inst1._id, departmentId: dept1._id, programmeId: prog1._id, semesterNumber: 1, name: 'Algorithms', code: 'CS101', credits: 4, subjectType: 'THEORY' });
  const period1 = await Period.create({ institutionId: inst1._id, name: 'P1', periodNumber: 1, startTime: '09:00', endTime: '09:50' });

  const passwordHash = await bcrypt.hash('Pass1234!', 10);

  await User.create({ institutionId: inst1._id, email: 'admin@ati1.edu', passwordHash, fullName: 'Admin 1', role: 'COLLEGE_ADMIN', status: 'active' });
  const advUser = await User.create({ institutionId: inst1._id, email: 'adv@ati1.edu', passwordHash, fullName: 'Advisor A', role: 'CLASS_ADVISOR', status: 'active' });
  const fac = await Faculty.create({ institutionId: inst1._id, userId: advUser._id, employeeId: 'FAC1', fullName: 'Advisor A', email: 'adv@ati1.edu', phone: '+91 9876543210', departmentId: dept1._id, designation: 'Assistant Professor', isClassAdvisor: true });
  await ClassAdvisorAssignment.create({ institutionId: inst1._id, facultyId: fac._id, departmentId: dept1._id, academicYearId: year1._id, semesterId: sem1._id, sectionId: secA._id, status: 'active' });

  const stu1User = await User.create({ institutionId: inst1._id, email: 'stu1@ati1.edu', passwordHash, fullName: 'Student One', role: 'STUDENT', status: 'active' });
  const stu1 = await Student.create({ institutionId: inst1._id, userId: stu1User._id, studentIdCode: 'S1', registerNumber: 'S1', rollNumber: 'S1', admissionNumber: 'S1', fullName: 'Student One', email: 'stu1@ati1.edu', mobileNumber: '+91 9876543211', departmentId: dept1._id, programmeId: prog1._id, academicYearId: year1._id, semesterId: sem1._id, sectionId: secA._id, qrIdToken: 'QR1' });
  student1Id = stu1._id.toString();

  const stu2User = await User.create({ institutionId: inst1._id, email: 'stu2@ati1.edu', passwordHash, fullName: 'Student Two', role: 'STUDENT', status: 'active' });
  const stu2 = await Student.create({ institutionId: inst1._id, userId: stu2User._id, studentIdCode: 'S2', registerNumber: 'S2', rollNumber: 'S2', admissionNumber: 'S2', fullName: 'Student Two', email: 'stu2@ati1.edu', mobileNumber: '+91 9876543212', departmentId: dept1._id, programmeId: prog1._id, academicYearId: year1._id, semesterId: sem1._id, sectionId: secB._id, qrIdToken: 'QR2' });
  student2Id = stu2._id.toString();

  const stuOtherUser = await User.create({ institutionId: inst2._id, email: 'stu3@ati2.edu', passwordHash, fullName: 'Other Inst Stu', role: 'STUDENT', status: 'active' });
  const stuOther = await Student.create({ institutionId: inst2._id, userId: stuOtherUser._id, studentIdCode: 'S3', registerNumber: 'S3', rollNumber: 'S3', admissionNumber: 'S3', fullName: 'Other Inst Stu', email: 'stu3@ati2.edu', mobileNumber: '+91 9876543213', departmentId: dept2._id, programmeId: prog2._id, academicYearId: year2._id, semesterId: sem2._id, sectionId: secOther._id, qrIdToken: 'QR3' });
  otherInstStudentId = stuOther._id.toString();

  await User.create({ institutionId: inst1._id, email: 'sec@ati1.edu', passwordHash, fullName: 'Sec 1', role: 'SECURITY', status: 'active' });

  const parUser = await User.create({ institutionId: inst1._id, email: 'par@ati1.edu', passwordHash, fullName: 'Parent 1', role: 'PARENT', status: 'active' });
  const par = await Parent.create({ institutionId: inst1._id, userId: parUser._id, fullName: 'Parent 1', email: 'par@ati1.edu', mobileNumber: '+91 9876543214' });
  await ParentStudentLink.create({ institutionId: inst1._id, parentId: par._id, studentId: stu1._id, relationship: 'Father' });

  // Create 5 attendance records for Student 1 (Section A), 0 for Student 2 (Section B)
  for (let i = 1; i <= 5; i++) {
    const dateStr = `2026-01-0${i}`;
    const sess = await AttendanceSession.create({
      institutionId: inst1._id,
      departmentId: dept1._id,
      academicYearId: year1._id,
      semesterId: sem1._id,
      sectionId: secA._id,
      subjectId: sub1._id,
      facultyId: fac._id,
      periodId: period1._id,
      periodNumber: 1,
      date: new Date(`${dateStr}T09:00:00Z`),
      dateString: dateStr,
      status: 'FINALIZED',
    });
    await AttendanceRecord.create({
      institutionId: inst1._id,
      sessionId: sess._id,
      studentId: stu1._id,
      departmentId: dept1._id,
      semesterId: sem1._id,
      sectionId: secA._id,
      subjectId: sub1._id,
      facultyId: fac._id,
      date: new Date(`${dateStr}T09:00:00Z`),
      dateString: dateStr,
      periodNumber: 1,
      status: i === 5 ? 'ABSENT' : 'PRESENT',
    });
  }

  const login = async (email: string) => {
    const res = await request(app).post('/api/v1/auth/login').send({ emailOrId: email, password: 'Pass1234!' });
    return res.body.data.accessToken as string;
  };

  adminToken = await login('admin@ati1.edu');
  advisorToken = await login('adv@ati1.edu');
  student1Token = await login('stu1@ati1.edu');
  student2Token = await login('stu2@ati1.edu');
  securityToken = await login('sec@ati1.edu');
  parentToken = await login('par@ati1.edu');
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

describe('AI Analytics Role-Based Access & Empty/Data States', () => {
  it('returns real analytics for Student 1 with >=5 records and empty state for Student 2 with 0 records', async () => {
    const res1 = await request(app)
      .get('/api/v1/ai/my-insights')
      .set('Authorization', `Bearer ${student1Token}`);
    expect(res1.status).toBe(200);
    expect(res1.body.data.hasData).toBe(true);
    expect(res1.body.data.deterministicSummary.overall.totalConducted).toBe(5);
    expect(res1.body.data.deterministicSummary.overall.percentage).toBe(80);

    const res2 = await request(app)
      .get('/api/v1/ai/my-insights')
      .set('Authorization', `Bearer ${student2Token}`);
    expect(res2.status).toBe(200);
    expect(res2.body.data.hasData).toBe(false);
    expect(res2.body.data.message).toMatch(/No analytics data available yet/i);
  });

  it('prevents Student from accessing another student AI predictions or recommendations', async () => {
    const predRes = await request(app)
      .post(`/api/v1/ai/predict/${student2Id}`)
      .set('Authorization', `Bearer ${student1Token}`);
    expect(predRes.status).toBe(403);

    const recRes = await request(app)
      .get(`/api/v1/ai/recommendations?studentId=${student2Id}`)
      .set('Authorization', `Bearer ${student1Token}`);
    expect(recRes.status).toBe(403);
  });

  it('scopes Class Advisor to assigned section only', async () => {
    const okRes = await request(app)
      .post(`/api/v1/ai/predict/${student1Id}`)
      .set('Authorization', `Bearer ${advisorToken}`);
    expect(okRes.status).toBe(200);

    const deniedRes = await request(app)
      .post(`/api/v1/ai/predict/${student2Id}`)
      .set('Authorization', `Bearer ${advisorToken}`);
    expect(deniedRes.status).toBe(403);
  });

  it('blocks Security from student AI analytics and blocks Parent from unlinked students', async () => {
    const secPred = await request(app)
      .post(`/api/v1/ai/predict/${student1Id}`)
      .set('Authorization', `Bearer ${securityToken}`);
    expect(secPred.status).toBe(403);

    const secAnom = await request(app)
      .get('/api/v1/ai/anomalies')
      .set('Authorization', `Bearer ${securityToken}`);
    expect(secAnom.status).toBe(403);

    const parDenied = await request(app)
      .post(`/api/v1/ai/predict/${student2Id}`)
      .set('Authorization', `Bearer ${parentToken}`);
    expect(parDenied.status).toBe(403);
  });

  it('prevents College Admin from accessing students in another institution', async () => {
    const res = await request(app)
      .post(`/api/v1/ai/predict/${otherInstStudentId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(403);
  });
});
