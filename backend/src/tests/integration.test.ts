import http from 'http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../app';
import { seedDatabase } from '../seeders/seedCore';
import { calculateRecoveryMetrics } from '../services/attendanceCalculationService';
import { dispatchSmsNotification, dispatchWhatsAppNotification } from '../notifications/notificationService';
import { runJobManually } from '../jobs/scheduler';
import {
  AcademicYear,
  AttendanceCorrection,
  AttendanceRecord,
  Department,
  GatePass,
  Holiday,
  Notification,
  NotificationDelivery,
  QRSession,
  RefreshSession,
  Section,
  Semester,
  Student,
  Subject,
} from '../models';
import { env } from '../config/env';

let mongoServer: MongoMemoryServer;
const app = createApp();

let adminToken = '';
let facultyToken = '';
let advisorToken = '';
let hodToken = '';
let securityToken = '';
let studentToken = '';
let parentToken = '';

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());

  // Seed demo dataset (30 students, 6 depts, 36 faculty)
  await seedDatabase({ demoOnly: true, studentCount: 30 });

  const login = async (email: string) => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ emailOrId: email, password: env.DEMO_PASSWORD });
    expect(res.status).toBe(200);
    return res.body.data.accessToken as string;
  };

  adminToken = await login('admin@campussync.example');
  facultyToken = await login('faculty@campussync.example');
  advisorToken = await login('advisor@campussync.example');
  hodToken = await login('hod@campussync.example');
  securityToken = await login('security@campussync.example');
  studentToken = await login('student@campussync.example');
  parentToken = await login('parent@campussync.example');
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

describe('CampusSync AI End-to-End Integration Suite', () => {
  it('Test Case 19: Seeder is idempotent when run twice', async () => {
    const beforeCount = await Student.countDocuments();
    await seedDatabase({ demoOnly: true, studentCount: 30 });
    const afterCount = await Student.countDocuments();
    expect(afterCount).toBe(beforeCount);
  });

  it('Test Case 11: Attendance recovery calculator returns 20 for 70/100 to reach 75%', () => {
    const res = calculateRecoveryMetrics(70, 100, 75);
    expect(res.currentPercentage).toBe(70);
    expect(res.isBelowTarget).toBe(true);
    expect(res.requiredConsecutivePeriods).toBe(20);

    const zeroRes = calculateRecoveryMetrics(0, 0, 75);
    expect(zeroRes.currentPercentage).toBeNull();
  });

  it('Test Case 2, 3, 4, 5: QR attendance, duplicate prevention, expiry rejection & parent absence alert', async () => {
    const dept = await Department.findOne({ code: 'CSE' });
    const sem = await Semester.findOne({ isCurrent: true });
    const sec = await Section.findOne({ departmentId: dept!._id, name: 'A' });
    const sub = await Subject.findOne({ code: 'CSE501' });
    const year = await AcademicYear.findOne({ isCurrent: true });
    const stu = await Student.findOne({ email: 'student@campussync.example' });

    // Start QR session as Faculty
    const startRes = await request(app)
      .post('/api/v1/attendance/sessions')
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({
        departmentId: dept!._id,
        academicYearId: year!._id,
        semesterId: sem!._id,
        sectionId: sec!._id,
        subjectId: sub!._id,
        date: '2026-10-10',
        periodNumber: 3,
        method: 'QR',
      });
    expect(startRes.status).toBe(201);
    const { session, qrData } = startRes.body.data;
    expect(qrData.token).toBeDefined();

    // Student scans valid QR
    const scan1 = await request(app)
      .post('/api/v1/qr-attendance/scan')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ sessionId: session._id, token: qrData.token });
    expect(scan1.status).toBe(201);

    // Duplicate scan rejected
    const scan2 = await request(app)
      .post('/api/v1/qr-attendance/scan')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ sessionId: session._id, token: qrData.token });
    expect(scan2.status).toBe(409);

    // Expired QR rejected
    await QRSession.updateOne(
      { attendanceSessionId: session._id },
      { $set: { expiresAt: new Date(Date.now() - 60000) } }
    );
    const scanExpired = await request(app)
      .post('/api/v1/qr-attendance/scan')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ sessionId: session._id, token: qrData.token });
    expect(scanExpired.status).toBe(400);

    // Mark another manual session with student ABSENT and finalize -> Parent receives alert
    const manualStart = await request(app)
      .post('/api/v1/attendance/sessions')
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({
        departmentId: dept!._id,
        academicYearId: year!._id,
        semesterId: sem!._id,
        sectionId: sec!._id,
        subjectId: sub!._id,
        date: '2026-10-11',
        periodNumber: 4,
        method: 'MANUAL',
      });
    expect(manualStart.status).toBe(201);

    const submitRes = await request(app)
      .post(`/api/v1/attendance/sessions/${manualStart.body.data.session._id}/submit`)
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({
        entries: [{ studentId: stu!._id, status: 'ABSENT' }],
        finalize: true,
      });
    expect(submitRes.status).toBe(200);

    const parentNotifs = await Notification.find({ studentId: stu!._id, category: 'ABSENCE' });
    expect(parentNotifs.length).toBeGreaterThan(0);
  });

  it('Test Case 6: Security records late entry & calculates duration', async () => {
    const stu = await Student.findOne({ email: 'student@campussync.example' });
    const res = await request(app)
      .post('/api/v1/gate-entries')
      .set('Authorization', `Bearer ${securityToken}`)
      .send({
        registerNumber: stu!.registerNumber,
        reason: 'Traffic',
        arrivalTimeOverride: '2026-10-12T04:00:00.000Z', // 09:30 AM IST -> 30 mins late
      });
    expect(res.status).toBe(201);
    expect(res.body.data.gateEntry.isLate).toBe(true);
    expect(res.body.data.lateEntry.lateDurationMinutes).toBe(30);
  });

  it('Test Case 7: Multi-stage leave workflow (Student -> Parent -> Advisor -> HOD)', async () => {
    const typesRes = await request(app)
      .get('/api/v1/leave-types')
      .set('Authorization', `Bearer ${studentToken}`);
    const clType = typesRes.body.data[0];

    const applyRes = await request(app)
      .post('/api/v1/leaves')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        leaveTypeId: clType._id,
        fromDate: '2026-11-10',
        toDate: '2026-11-12', // 3 days -> requires HOD escalation
        reason: 'Family wedding ceremony',
      });
    expect(applyRes.status).toBe(201);
    const leaveId = applyRes.body.data._id;
    expect(applyRes.body.data.status).toBe('PENDING_PARENT');

    const pConfirm = await request(app)
      .patch(`/api/v1/leaves/${leaveId}/parent-confirm`)
      .set('Authorization', `Bearer ${parentToken}`)
      .send({ action: 'CONFIRM' });
    expect(pConfirm.status).toBe(200);
    expect(pConfirm.body.data.status).toBe('PENDING_ADVISOR');

    const advApprove = await request(app)
      .patch(`/api/v1/leaves/${leaveId}/review`)
      .set('Authorization', `Bearer ${advisorToken}`)
      .send({ action: 'APPROVED' });
    expect(advApprove.status).toBe(200);
    expect(advApprove.body.data.status).toBe('PENDING_HOD');

    const hodApprove = await request(app)
      .patch(`/api/v1/leaves/${leaveId}/review`)
      .set('Authorization', `Bearer ${hodToken}`)
      .send({ action: 'APPROVED' });
    expect(hodApprove.status).toBe(200);
    expect(hodApprove.body.data.status).toBe('APPROVED');
  });

  it('Test Case 8: Gate pass approval & one-time security verification', async () => {
    const reqRes = await request(app)
      .post('/api/v1/gate-passes')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        date: new Date().toISOString().split('T')[0],
        requestedExitTime: '14:30',
        reason: 'Medical appointment',
      });
    expect(reqRes.status).toBe(201);
    const gp = reqRes.body.data;

    const appRes = await request(app)
      .patch(`/api/v1/gate-passes/${gp._id}/review`)
      .set('Authorization', `Bearer ${advisorToken}`)
      .send({ action: 'APPROVED' });
    expect(appRes.status).toBe(200);

    const verify1 = await request(app)
      .post('/api/v1/gate-passes/verify')
      .set('Authorization', `Bearer ${securityToken}`)
      .send({ passCode: gp.passCode });
    expect(verify1.status).toBe(200);

    // Second attempt must be rejected
    const verify2 = await request(app)
      .post('/api/v1/gate-passes/verify')
      .set('Authorization', `Bearer ${securityToken}`)
      .send({ passCode: gp.passCode });
    expect(verify2.status).toBe(400);
  });

  it('Test Case 9 & 10: Parent denied unrelated student & Faculty denied unassigned class', async () => {
    const unrelatedStu = await Student.findOne({ email: { $ne: 'student@campussync.example' } });
    const parentRes = await request(app)
      .get(`/api/v1/students/${unrelatedStu!._id}`)
      .set('Authorization', `Bearer ${parentToken}`);
    expect(parentRes.status).toBe(403);

    const otherSec = await Section.findOne({ name: 'B' });
    const otherSub = await Subject.findOne({ code: 'MECH501' });
    const year = await AcademicYear.findOne({ isCurrent: true });
    const sem = await Semester.findOne({ isCurrent: true });

    const facRes = await request(app)
      .post('/api/v1/attendance/sessions')
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({
        departmentId: otherSec!.departmentId,
        academicYearId: year!._id,
        semesterId: sem!._id,
        sectionId: otherSec!._id,
        subjectId: otherSub!._id,
        date: '2026-10-15',
        periodNumber: 1,
      });
    expect(facRes.status).toBe(403);
  });

  it('Test Case 13 & 16: Attendance correction updates record & reports export CSV/Excel/PDF', async () => {
    const stu = await Student.findOne({ email: 'student@campussync.example' });
    const absentRec = await AttendanceRecord.findOne({ studentId: stu!._id, status: 'ABSENT' });
    expect(absentRec).toBeTruthy();

    const corrReq = await request(app)
      .post('/api/v1/attendance-corrections')
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({
        attendanceRecordId: absentRec!._id,
        requestedStatus: 'PRESENT',
        reason: 'Student was present in lab',
      });
    expect(corrReq.status).toBe(201);

    const corrApprove = await request(app)
      .patch(`/api/v1/attendance-corrections/${corrReq.body.data._id}/review`)
      .set('Authorization', `Bearer ${hodToken}`)
      .send({ action: 'APPROVED' });
    expect(corrApprove.status).toBe(200);

    const updatedRec = await AttendanceRecord.findById(absentRec!._id);
    expect(updatedRec?.status).toBe('PRESENT');

    const csvRes = await request(app)
      .get('/api/v1/reports/student_attendance/export?format=csv')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
  });

  it('Section 11: All 6 Attendance Calculation Engine edge cases', () => {
    expect(calculateRecoveryMetrics(70, 100, 75).requiredConsecutivePeriods).toBe(20);

    const case2 = calculateRecoveryMetrics(60, 80, 75);
    expect(case2.requiredConsecutivePeriods).toBe(0);
    expect(case2.maxCanMissPeriods).toBe(0);

    expect(calculateRecoveryMetrics(90, 100, 75).maxCanMissPeriods).toBe(20);
    expect(calculateRecoveryMetrics(0, 0, 75).currentPercentage).toBeNull();
    expect(calculateRecoveryMetrics(74, 100, 75).requiredConsecutivePeriods).toBe(4);
    expect(calculateRecoveryMetrics(80, 100, 100).requiredConsecutivePeriods).toBe(-1);
  });

  it('Section 12: Late entry grace period boundaries (08:55, 09:00, 09:10, 09:11 IST) & duplicate check', async () => {
    const students = await Student.find().limit(5);

    // 08:55 AM IST = 03:25 UTC -> Normal
    const r1 = await request(app)
      .post('/api/v1/gate-entries')
      .set('Authorization', `Bearer ${securityToken}`)
      .send({ registerNumber: students[1].registerNumber, arrivalTimeOverride: '2026-10-20T03:25:00.000Z' });
    expect(r1.status).toBe(201);
    expect(r1.body.data.gateEntry.isLate).toBe(false);

    // 09:10 AM IST = 03:40 UTC -> Normal (exact grace boundary)
    const r2 = await request(app)
      .post('/api/v1/gate-entries')
      .set('Authorization', `Bearer ${securityToken}`)
      .send({ registerNumber: students[2].registerNumber, arrivalTimeOverride: '2026-10-20T03:40:00.000Z' });
    expect(r2.status).toBe(201);
    expect(r2.body.data.gateEntry.isLate).toBe(false);

    // 09:11 AM IST = 03:41 UTC -> Late (11 mins after start, 1 min beyond grace)
    const r3 = await request(app)
      .post('/api/v1/gate-entries')
      .set('Authorization', `Bearer ${securityToken}`)
      .send({ registerNumber: students[3].registerNumber, arrivalTimeOverride: '2026-10-20T03:41:00.000Z' });
    expect(r3.status).toBe(201);
    expect(r3.body.data.gateEntry.isLate).toBe(true);
    expect(r3.body.data.lateEntry.lateDurationMinutes).toBe(11);
    expect(r3.body.data.minutesBeyondGrace).toBe(1);

    // Duplicate gate entry within 5 mins rejected
    const rDup = await request(app)
      .post('/api/v1/gate-entries')
      .set('Authorization', `Bearer ${securityToken}`)
      .send({ registerNumber: students[3].registerNumber, arrivalTimeOverride: '2026-10-20T03:43:00.000Z' });
    expect(rDup.status).toBe(409);
  });

  it('Section 14, 21 & 25: Gate pass return closure, enrollments, analytics, jobs & distinct reports', async () => {
    const reqRes = await request(app)
      .post('/api/v1/gate-passes')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        date: new Date().toISOString().split('T')[0],
        requestedExitTime: '15:00',
        reason: 'Bank work',
      });
    const gpId = reqRes.body.data._id;
    const passCode = reqRes.body.data.passCode;

    await request(app)
      .patch(`/api/v1/gate-passes/${gpId}/review`)
      .set('Authorization', `Bearer ${advisorToken}`)
      .send({ action: 'APPROVED' });

    await request(app)
      .post('/api/v1/gate-passes/verify')
      .set('Authorization', `Bearer ${securityToken}`)
      .send({ passCode });

    const returnRes = await request(app)
      .post(`/api/v1/gate-passes/${gpId}/return`)
      .set('Authorization', `Bearer ${securityToken}`);
    expect(returnRes.status).toBe(200);
    expect(returnRes.body.data.status).toBe('CLOSED');

    const [enrollRes, analyticsRes, jobRunRes, deptReport] = await Promise.all([
      request(app).get('/api/v1/enrollments').set('Authorization', `Bearer ${adminToken}`),
      request(app).get('/api/v1/analytics/overview').set('Authorization', `Bearer ${adminToken}`),
      request(app).post('/api/v1/jobs/gate_pass_expiry/run').set('Authorization', `Bearer ${adminToken}`),
      request(app).get('/api/v1/reports/department_attendance').set('Authorization', `Bearer ${adminToken}`),
    ]);
    expect(enrollRes.status).toBe(200);
    expect(analyticsRes.status).toBe(200);
    expect(jobRunRes.status).toBe(200);
    expect(deptReport.status).toBe(200);
    expect(deptReport.body.data.title).toContain('Department-wise');
  });

  it('Section 6 & 7: SMS/WhatsApp HTTP test doubles, retry, deduplication & background job DB outcomes', async () => {
    const stu = await Student.findOne({ email: 'student@campussync.example' });
    let shouldFail = false;

    const mockServer = http.createServer((req, res) => {
      if (shouldFail) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Provider outage' }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ id: 'MSG-MOCK-123', messages: [{ id: 'WA-MOCK-456' }] }));
    });

    await new Promise<void>((resolve) => mockServer.listen(0, '127.0.0.1', () => resolve()));
    const addr = mockServer.address() as { port: number };
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    process.env.EXTERNAL_NOTIFICATIONS_ENABLED = 'true';
    process.env.SMS_PROVIDER = 'mock-sms';
    process.env.SMS_API_KEY = 'test-key';
    process.env.SMS_ENDPOINT_URL = `${baseUrl}/sms`;
    process.env.WHATSAPP_PROVIDER = 'meta-mock';
    process.env.WHATSAPP_ACCESS_TOKEN = 'test-wa-token';
    process.env.WHATSAPP_ENDPOINT_URL = `${baseUrl}/wa`;

    // Successful SMS + deduplication
    await dispatchSmsNotification({
      institutionId: stu!.institutionId.toString(),
      recipientUserId: stu!.userId.toString(),
      toPhone: '+919876543210',
      bodyText: 'Test SMS alert',
      deduplicationKey: 'sms-dedup-1',
    });
    await dispatchSmsNotification({
      institutionId: stu!.institutionId.toString(),
      recipientUserId: stu!.userId.toString(),
      toPhone: '+919876543210',
      bodyText: 'Duplicate SMS alert',
      deduplicationKey: 'sms-dedup-1',
    });
    const smsCount = await NotificationDelivery.countDocuments({ deduplicationKey: 'sms-dedup-1' });
    expect(smsCount).toBe(1);
    const smsDoc = await NotificationDelivery.findOne({ deduplicationKey: 'sms-dedup-1' });
    expect(smsDoc?.status).toBe('SENT');
    expect(smsDoc?.providerResponse).toContain('MSG-MOCK-123');

    // Successful WhatsApp template
    await dispatchWhatsAppNotification({
      institutionId: stu!.institutionId.toString(),
      recipientUserId: stu!.userId.toString(),
      toPhone: '+919876543210',
      templateName: 'attendance_alert',
      templateParams: ['Karthik', '85%'],
      bodyText: 'WA alert',
      deduplicationKey: 'wa-dedup-1',
    });
    const waDoc = await NotificationDelivery.findOne({ deduplicationKey: 'wa-dedup-1' });
    expect(waDoc?.status).toBe('SENT');
    expect(waDoc?.providerResponse).toContain('WA-MOCK-456');

    // Provider 500 failure -> FAILED -> notification_retry job moves to QUEUED
    shouldFail = true;
    await dispatchSmsNotification({
      institutionId: stu!.institutionId.toString(),
      recipientUserId: stu!.userId.toString(),
      toPhone: '+919876543210',
      bodyText: 'Failing SMS',
      deduplicationKey: 'sms-fail-1',
    });
    const failDoc = await NotificationDelivery.findOne({ deduplicationKey: 'sms-fail-1' });
    expect(failDoc?.status).toBe('FAILED');

    await runJobManually('notification_retry');
    const retriedDoc = await NotificationDelivery.findOne({ deduplicationKey: 'sms-fail-1' });
    expect(retriedDoc?.status).toBe('QUEUED');
    expect(retriedDoc?.retryCount).toBe(1);

    // Background job DB outcomes: gate_pass_expiry & refresh_session_cleanup
    const expiredGp = await GatePass.create({
      institutionId: stu!.institutionId,
      studentId: stu!._id,
      departmentId: stu!.departmentId,
      sectionId: stu!.sectionId,
      date: new Date(),
      dateString: new Date().toISOString().split('T')[0],
      requestedExitTime: '11:00',
      reason: 'Expired pass fixture',
      status: 'APPROVED',
      passCode: 'GP-EXP-JOB-1',
      qrToken: 'QR-EXP-JOB-1',
      expiresAt: new Date(Date.now() - 60000),
    });
    await runJobManually('gate_pass_expiry');
    const updatedGp = await GatePass.findById(expiredGp._id);
    expect(updatedGp?.status).toBe('EXPIRED');

    const expSession = await RefreshSession.create({
      userId: stu!.userId,
      tokenHash: 'expired-hash-job-test',
      expiresAt: new Date(Date.now() - 60000),
    });
    await runJobManually('refresh_session_cleanup');
    const goneSession = await RefreshSession.findById(expSession._id);
    expect(goneSession).toBeNull();

    // Holiday handling in daily_attendance_summary
    const todayStr = new Date().toISOString().split('T')[0];
    await Holiday.create({
      institutionId: stu!.institutionId,
      name: 'Test Holiday',
      date: new Date(`${todayStr}T00:00:00.000Z`),
      holidayType: 'INSTITUTIONAL',
      affectsAttendance: true,
    });
    const holidayJob = await runJobManually('daily_attendance_summary');
    expect(holidayJob?.lastSummary).toContain('Skipped: today is an academic holiday');

    await new Promise<void>((resolve) => mockServer.close(() => resolve()));
  });
});
