import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { createApp } from '../app';
import {
  AcademicYear,
  ClassAdvisorAssignment,
  Classroom,
  Department,
  Faculty,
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
  Timetable,
  User,
} from '../models';

const app = createApp();
const TEST_DB_URI = 'mongodb://127.0.0.1:27017/campus_sync_ai_test_tt';

let adminToken = '';
let cseHodToken = '';
let eceHodToken = '';
let cseAdvisorToken = '';
let cseFacultyToken = '';
let cseStudentToken = '';
let cseParentToken = '';
let eceStudentToken = '';

let yearId = '';
let semId = '';
let cseDeptId = '';
let cseSecAId = '';
let cseSecBId = '';
let eceSecAId = '';
let cseSub1Id = '';
let cseSub2Id = '';
let cseFacId = '';
let eceFacId = '';
let room1Id = '';
let room2Id = '';
let period1Id = '';
let period2Id = '';
let createdSlotId = '';

beforeAll(async () => {
  await mongoose.connect(TEST_DB_URI);
  await mongoose.connection.dropDatabase();

  await Role.create([
    { name: 'COLLEGE_ADMIN', displayName: 'College Admin', description: 'Admin', permissions: ['*'] },
    { name: 'HOD', displayName: 'HOD', description: 'HOD', permissions: ['*'] },
    { name: 'CLASS_ADVISOR', displayName: 'Class Advisor', description: 'Advisor', permissions: ['*'] },
    { name: 'FACULTY', displayName: 'Faculty', description: 'Faculty', permissions: ['*'] },
    { name: 'STUDENT', displayName: 'Student', description: 'Student', permissions: ['self.read'] },
    { name: 'PARENT', displayName: 'Parent', description: 'Parent', permissions: ['child.read'] },
  ]);

  const inst = await Institution.create({
    name: 'Timetable Test Inst',
    code: 'TTI',
    email: 'tti@edu.test',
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
    name: 'Semester 1',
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
  const cseSecB = await Section.create({
    institutionId: inst._id,
    departmentId: cseDept._id,
    programmeId: cseProg._id,
    academicYearId: year._id,
    semesterId: sem._id,
    name: 'B',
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
  cseSecBId = cseSecB._id.toString();
  eceSecAId = eceSecA._id.toString();

  const cseSub1 = await Subject.create({
    institutionId: inst._id,
    departmentId: cseDept._id,
    programmeId: cseProg._id,
    semesterNumber: 1,
    name: 'Data Structures',
    code: 'CS101',
  });
  const cseSub2 = await Subject.create({
    institutionId: inst._id,
    departmentId: cseDept._id,
    programmeId: cseProg._id,
    semesterNumber: 1,
    name: 'Algorithms',
    code: 'CS102',
  });
  cseSub1Id = cseSub1._id.toString();
  cseSub2Id = cseSub2._id.toString();

  const room1 = await Classroom.create({ institutionId: inst._id, name: 'Room 101', code: 'R101' });
  const room2 = await Classroom.create({ institutionId: inst._id, name: 'Lab 202', code: 'L202', roomType: 'LAB' });
  room1Id = room1._id.toString();
  room2Id = room2._id.toString();

  const period1 = await Period.create({
    institutionId: inst._id,
    periodNumber: 1,
    name: 'Period 1',
    startTime: '09:00',
    endTime: '09:50',
  });
  const period2 = await Period.create({
    institutionId: inst._id,
    periodNumber: 2,
    name: 'Period 2',
    startTime: '09:55',
    endTime: '10:45',
  });
  period1Id = period1._id.toString();
  period2Id = period2._id.toString();

  const passwordHash = await bcrypt.hash('Pass1234!', 10);

  await User.create({
    institutionId: inst._id,
    email: 'admin@tt.edu',
    passwordHash,
    fullName: 'Admin TT',
    role: 'COLLEGE_ADMIN',
    status: 'active',
  });

  const cseHodUser = await User.create({
    institutionId: inst._id,
    email: 'csehod@tt.edu',
    passwordHash,
    fullName: 'CSE HOD',
    role: 'HOD',
    status: 'active',
  });
  await Faculty.create({
    institutionId: inst._id,
    userId: cseHodUser._id,
    employeeId: 'HODCSE',
    fullName: 'CSE HOD',
    email: 'csehod@tt.edu',
    phone: '+91 9876500001',
    departmentId: cseDept._id,
    designation: 'HOD',
    isHod: true,
  });

  const eceHodUser = await User.create({
    institutionId: inst._id,
    email: 'ecehod@tt.edu',
    passwordHash,
    fullName: 'ECE HOD',
    role: 'HOD',
    status: 'active',
  });
  const eceFac = await Faculty.create({
    institutionId: inst._id,
    userId: eceHodUser._id,
    employeeId: 'HODECE',
    fullName: 'ECE HOD',
    email: 'ecehod@tt.edu',
    phone: '+91 9876500002',
    departmentId: eceDept._id,
    designation: 'HOD',
    isHod: true,
  });
  eceFacId = eceFac._id.toString();

  const cseAdvUser = await User.create({
    institutionId: inst._id,
    email: 'cseadv@tt.edu',
    passwordHash,
    fullName: 'CSE Advisor',
    role: 'CLASS_ADVISOR',
    status: 'active',
  });
  const cseAdvFac = await Faculty.create({
    institutionId: inst._id,
    userId: cseAdvUser._id,
    employeeId: 'ADVCSE',
    fullName: 'CSE Advisor',
    email: 'cseadv@tt.edu',
    phone: '+91 9876500003',
    departmentId: cseDept._id,
    designation: 'Assistant Professor',
    isClassAdvisor: true,
  });
  await ClassAdvisorAssignment.create({
    institutionId: inst._id,
    facultyId: cseAdvFac._id,
    departmentId: cseDept._id,
    academicYearId: year._id,
    semesterId: sem._id,
    sectionId: cseSecA._id,
    status: 'active',
  });

  const cseFacUser = await User.create({
    institutionId: inst._id,
    email: 'csefac@tt.edu',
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
    email: 'csefac@tt.edu',
    phone: '+91 9876500004',
    departmentId: cseDept._id,
    designation: 'Professor',
  });
  cseFacId = cseFac._id.toString();

  const cseStuUser = await User.create({
    institutionId: inst._id,
    email: 'stucse@tt.edu',
    passwordHash,
    fullName: 'CSE Student',
    role: 'STUDENT',
    status: 'active',
  });
  const cseStu = await Student.create({
    institutionId: inst._id,
    userId: cseStuUser._id,
    studentIdCode: 'CSEA1',
    registerNumber: 'CSEA1',
    rollNumber: 'CSEA1',
    admissionNumber: 'CSEA1',
    fullName: 'CSE Student',
    email: 'stucse@tt.edu',
    mobileNumber: '+91 9876500011',
    departmentId: cseDept._id,
    programmeId: cseProg._id,
    academicYearId: year._id,
    semesterId: sem._id,
    sectionId: cseSecA._id,
    qrIdToken: 'QRCSE1',
  });

  const eceStuUser = await User.create({
    institutionId: inst._id,
    email: 'stuece@tt.edu',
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
    email: 'stuece@tt.edu',
    mobileNumber: '+91 9876500012',
    departmentId: eceDept._id,
    programmeId: eceProg._id,
    academicYearId: year._id,
    semesterId: sem._id,
    sectionId: eceSecA._id,
    qrIdToken: 'QRECE1',
  });

  const cseParUser = await User.create({
    institutionId: inst._id,
    email: 'parcse@tt.edu',
    passwordHash,
    fullName: 'CSE Parent',
    role: 'PARENT',
    status: 'active',
  });
  const csePar = await Parent.create({
    institutionId: inst._id,
    userId: cseParUser._id,
    fullName: 'CSE Parent',
    email: 'parcse@tt.edu',
    mobileNumber: '+91 9876500020',
  });
  await ParentStudentLink.create({
    institutionId: inst._id,
    parentId: csePar._id,
    studentId: cseStu._id,
    relationship: 'Father',
  });

  const login = async (email: string) => {
    const res = await request(app).post('/api/v1/auth/login').send({ emailOrId: email, password: 'Pass1234!' });
    return res.body.data.accessToken as string;
  };

  adminToken = await login('admin@tt.edu');
  cseHodToken = await login('csehod@tt.edu');
  eceHodToken = await login('ecehod@tt.edu');
  cseAdvisorToken = await login('cseadv@tt.edu');
  cseFacultyToken = await login('csefac@tt.edu');
  cseStudentToken = await login('stucse@tt.edu');
  cseParentToken = await login('parcse@tt.edu');
  eceStudentToken = await login('stuece@tt.edu');
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

describe('Timetable Creation and HOD Approval Workflow', () => {
  it('blocks invalid start/end times and unauthorized sections/departments for Class Adviser', async () => {
    const badTime = await request(app)
      .post('/api/v1/timetables')
      .set('Authorization', `Bearer ${cseAdvisorToken}`)
      .send({
        academicYearId: yearId,
        semesterId: semId,
        sectionId: cseSecAId,
        dayOfWeek: 'MON',
        periodId: period1Id,
        subjectId: cseSub1Id,
        facultyId: cseFacId,
        classroomId: room1Id,
        startTime: '10:00',
        endTime: '09:00',
      });
    expect(badTime.status).toBe(400);

    const unassignedSec = await request(app)
      .post('/api/v1/timetables')
      .set('Authorization', `Bearer ${cseAdvisorToken}`)
      .send({
        academicYearId: yearId,
        semesterId: semId,
        sectionId: cseSecBId,
        dayOfWeek: 'MON',
        periodId: period1Id,
        subjectId: cseSub1Id,
        facultyId: cseFacId,
        classroomId: room1Id,
        startTime: '09:00',
        endTime: '09:50',
      });
    expect(unassignedSec.status).toBe(403);

    const wrongDeptFaculty = await request(app)
      .post('/api/v1/timetables')
      .set('Authorization', `Bearer ${cseAdvisorToken}`)
      .send({
        academicYearId: yearId,
        semesterId: semId,
        sectionId: cseSecAId,
        dayOfWeek: 'MON',
        periodId: period1Id,
        subjectId: cseSub1Id,
        facultyId: eceFacId,
        classroomId: room1Id,
        startTime: '09:00',
        endTime: '09:50',
      });
    expect(wrongDeptFaculty.status).toBe(403);
  });

  it('allows CSE Class Adviser to create a DRAFT timetable entry and prevents conflicts', async () => {
    const res = await request(app)
      .post('/api/v1/timetables')
      .set('Authorization', `Bearer ${cseAdvisorToken}`)
      .send({
        academicYearId: yearId,
        semesterId: semId,
        sectionId: cseSecAId,
        dayOfWeek: 'MON',
        periodId: period1Id,
        subjectId: cseSub1Id,
        facultyId: cseFacId,
        classroomId: room1Id,
        startTime: '09:00',
        endTime: '09:50',
      });
    expect(res.status).toBe(201);
    expect(res.body.data.approvalStatus).toBe('DRAFT');
    createdSlotId = res.body.data._id;

    // Duplicate section period
    const dupPeriod = await request(app)
      .post('/api/v1/timetables')
      .set('Authorization', `Bearer ${cseAdvisorToken}`)
      .send({
        academicYearId: yearId,
        semesterId: semId,
        sectionId: cseSecAId,
        dayOfWeek: 'MON',
        periodId: period1Id,
        subjectId: cseSub2Id,
        facultyId: cseFacId,
        classroomId: room2Id,
        startTime: '09:00',
        endTime: '09:50',
      });
    expect(dupPeriod.status).toBe(409);

    // Faculty double-booking in another section via Admin
    const facConflict = await request(app)
      .post('/api/v1/timetables')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        academicYearId: yearId,
        semesterId: semId,
        sectionId: cseSecBId,
        dayOfWeek: 'MON',
        periodId: period1Id,
        subjectId: cseSub2Id,
        facultyId: cseFacId,
        classroomId: room2Id,
        startTime: '09:10',
        endTime: '09:40',
      });
    expect(facConflict.status).toBe(409);

    // Classroom double-booking in another section via Admin
    const roomConflict = await request(app)
      .post('/api/v1/timetables')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        academicYearId: yearId,
        semesterId: semId,
        sectionId: cseSecBId,
        dayOfWeek: 'MON',
        periodId: period1Id,
        subjectId: cseSub2Id,
        facultyId: eceFacId,
        classroomId: room1Id,
        startTime: '09:10',
        endTime: '09:40',
      });
    expect(roomConflict.status).toBe(409);
  });

  it('hides DRAFT timetables from Students, Parents, and Faculty until HOD approves', async () => {
    const stuRes = await request(app).get('/api/v1/timetables').set('Authorization', `Bearer ${cseStudentToken}`);
    expect(stuRes.status).toBe(200);
    expect(stuRes.body.data).toHaveLength(0);

    const parRes = await request(app).get('/api/v1/timetables').set('Authorization', `Bearer ${cseParentToken}`);
    expect(parRes.status).toBe(200);
    expect(parRes.body.data).toHaveLength(0);

    const facRes = await request(app).get('/api/v1/timetables').set('Authorization', `Bearer ${cseFacultyToken}`);
    expect(facRes.status).toBe(200);
    expect(facRes.body.data).toHaveLength(0);
  });

  it('submits timetable to HOD, blocks cross-department HOD review, supports rejection & resubmission', async () => {
    const submitRes = await request(app)
      .post('/api/v1/timetables/submit')
      .set('Authorization', `Bearer ${cseAdvisorToken}`)
      .send({ semesterId: semId, sectionId: cseSecAId, academicYearId: yearId });
    expect(submitRes.status).toBe(200);

    const notifs = await Notification.find({ title: /Timetable Submitted/i });
    expect(notifs.length).toBeGreaterThan(0);

    // ECE HOD cannot see CSE approvals
    const eceApprovals = await request(app).get('/api/v1/timetables/approvals').set('Authorization', `Bearer ${eceHodToken}`);
    expect(eceApprovals.status).toBe(200);
    expect(eceApprovals.body.data.filter((a: any) => a.departmentId?._id === cseDeptId)).toHaveLength(0);

    // ECE HOD cannot review CSE timetable
    const eceReview = await request(app)
      .patch('/api/v1/timetables/review')
      .set('Authorization', `Bearer ${eceHodToken}`)
      .send({ semesterId: semId, sectionId: cseSecAId, action: 'APPROVED' });
    expect(eceReview.status).toBe(403);

    // CSE HOD must provide reason when rejecting
    const noReason = await request(app)
      .patch('/api/v1/timetables/review')
      .set('Authorization', `Bearer ${cseHodToken}`)
      .send({ semesterId: semId, sectionId: cseSecAId, action: 'REJECTED', rejectionReason: '' });
    expect(noReason.status).toBe(400);

    // CSE HOD rejects with reason
    const rejectRes = await request(app)
      .patch('/api/v1/timetables/review')
      .set('Authorization', `Bearer ${cseHodToken}`)
      .send({
        semesterId: semId,
        sectionId: cseSecAId,
        academicYearId: yearId,
        action: 'REJECTED',
        rejectionReason: 'Move Monday Period 1 to Lab 202',
      });
    expect(rejectRes.status).toBe(200);

    // Class Adviser updates classroom and resubmits
    const editRes = await request(app)
      .put(`/api/v1/timetables/${createdSlotId}`)
      .set('Authorization', `Bearer ${cseAdvisorToken}`)
      .send({ classroomId: room2Id, periodId: period2Id, startTime: '09:55', endTime: '10:45' });
    expect(editRes.status).toBe(200);
    expect(editRes.body.data.approvalStatus).toBe('DRAFT');

    const resubmitRes = await request(app)
      .post('/api/v1/timetables/submit')
      .set('Authorization', `Bearer ${cseAdvisorToken}`)
      .send({ semesterId: semId, sectionId: cseSecAId, academicYearId: yearId });
    expect(resubmitRes.status).toBe(200);
  });

  it('approves timetable by CSE HOD and makes it visible to CSE Student, Parent, and Faculty only', async () => {
    const approveRes = await request(app)
      .patch('/api/v1/timetables/review')
      .set('Authorization', `Bearer ${cseHodToken}`)
      .send({ semesterId: semId, sectionId: cseSecAId, academicYearId: yearId, action: 'APPROVED' });
    expect(approveRes.status).toBe(200);

    const saved = await Timetable.findById(createdSlotId);
    expect(saved?.approvalStatus).toBe('APPROVED');
    expect(saved?.approvalHistory.map((h) => h.action)).toEqual([
      'CREATED_DRAFT',
      'SUBMITTED_TO_HOD',
      'REJECTED',
      'UPDATED',
      'SUBMITTED_TO_HOD',
      'APPROVED',
    ]);

    const stuRes = await request(app).get('/api/v1/timetables').set('Authorization', `Bearer ${cseStudentToken}`);
    expect(stuRes.status).toBe(200);
    expect(stuRes.body.data).toHaveLength(1);
    expect(stuRes.body.data[0].classroomId.name).toBe('Lab 202');

    const parRes = await request(app).get('/api/v1/timetables').set('Authorization', `Bearer ${cseParentToken}`);
    expect(parRes.status).toBe(200);
    expect(parRes.body.data).toHaveLength(1);

    const facRes = await request(app).get('/api/v1/timetables').set('Authorization', `Bearer ${cseFacultyToken}`);
    expect(facRes.status).toBe(200);
    expect(facRes.body.data).toHaveLength(1);

    const eceStuRes = await request(app).get('/api/v1/timetables').set('Authorization', `Bearer ${eceStudentToken}`);
    expect(eceStuRes.status).toBe(200);
    expect(eceStuRes.body.data).toHaveLength(0);
  });
});
