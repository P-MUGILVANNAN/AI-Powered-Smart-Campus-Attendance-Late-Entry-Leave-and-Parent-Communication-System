import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { createApp } from '../app';
import {
  AttendancePolicy,
  Institution,
  LateEntryPolicy,
  LeavePolicy,
  Role,
  User,
} from '../models';

const app = createApp();
const TEST_DB_URI = 'mongodb://127.0.0.1:27017/campus_sync_ai_test_settings';

let adminToken = '';
let studentToken = '';
let instId = '';

beforeAll(async () => {
  await mongoose.connect(TEST_DB_URI);
  await mongoose.connection.dropDatabase();

  await Role.create([
    { name: 'COLLEGE_ADMIN', displayName: 'College Admin', description: 'Admin', permissions: ['*'] },
    { name: 'STUDENT', displayName: 'Student', description: 'Student', permissions: ['self.read'] },
  ]);

  const inst = await Institution.create({
    name: 'Settings Test Inst',
    code: 'STI',
    email: 'sti@edu.test',
    phone: '+91 9876543210',
    address: '1 Rd',
    city: 'Chennai',
    state: 'TN',
    country: 'India',
  });
  instId = inst._id.toString();

  const passwordHash = await bcrypt.hash('Pass1234!', 10);
  await User.create({ institutionId: inst._id, email: 'admin@sti.edu', passwordHash, fullName: 'Admin', role: 'COLLEGE_ADMIN', status: 'active' });
  await User.create({ institutionId: inst._id, email: 'stu@sti.edu', passwordHash, fullName: 'Student', role: 'STUDENT', status: 'active' });

  const login = async (email: string) => {
    const res = await request(app).post('/api/v1/auth/login').send({ emailOrId: email, password: 'Pass1234!' });
    return res.body.data.accessToken as string;
  };

  adminToken = await login('admin@sti.edu');
  studentToken = await login('stu@sti.edu');
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

describe('Enterprise System Settings API', () => {
  it('saves, retrieves, and syncs all 7 categories without exposing secrets', async () => {
    const payloads: Record<string, Record<string, unknown>> = {
      general: { institutionName: 'Enterprise Campus', academicYear: '2026-2027', timezone: 'UTC', smtpPass: 'should_be_stripped' },
      attendance: { minimumAttendancePercentage: 80, attendanceMarkingDeadlineMinutes: 20, requireAdminApproval: true, preventDuplicateAttendance: true, lateCountsAsPresent: false },
      late_entry: { collegeReportingTime: '08:45', gracePeriodMinutes: 15, lateEntryThresholdMonthly: 4, requireApprovalForLateEntry: true },
      leave: { maxLeaveDurationDays: 15, requireParentConfirmation: false, hodEscalationDaysThreshold: 3, requireSupportingDocument: true },
      notification: { attendanceAlerts: true, lateEntryAlerts: false, leaveNotifications: true, parentNotifications: true },
      ai: { attendanceRiskThreshold: 80, enablePredictions: true, minimumPeriodsForPrediction: 6, enableRecommendations: true },
      security: { sessionTimeoutMinutes: 30, minPasswordLength: 10, maxFailedLoginAttempts: 3, lockoutDurationMinutes: 30 },
    };

    for (const [category, settings] of Object.entries(payloads)) {
      const putRes = await request(app)
        .put('/api/v1/settings')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ category, settings });
      expect(putRes.status).toBe(200);
      expect(putRes.body.data.settings.smtpPass).toBeUndefined();

      const getRes = await request(app)
        .get(`/api/v1/settings?category=${category}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(getRes.status).toBe(200);
      expect(getRes.body.data[0].settings.smtpPass).toBeUndefined();
      for (const [k, v] of Object.entries(settings)) {
        if (k === 'smtpPass') continue;
        expect(getRes.body.data[0].settings[k]).toBe(v);
      }
    }

    // Verify policy models synced
    const attPolicy = await AttendancePolicy.findOne({ institutionId: instId }).lean();
    expect(attPolicy?.minimumAttendancePercentage).toBe(80);
    expect(attPolicy?.attendanceWindowMinutes).toBe(20);
    expect(attPolicy?.lateCountsAsPresent).toBe(false);

    const latePolicy = await LateEntryPolicy.findOne({ institutionId: instId }).lean();
    expect(latePolicy?.collegeStartTime).toBe('08:45');
    expect(latePolicy?.gracePeriodMinutes).toBe(15);

    const leavePolicy = await LeavePolicy.findOne({ institutionId: instId }).lean();
    expect(leavePolicy?.maxLeaveDurationDays).toBe(15);
    expect(leavePolicy?.requireParentConfirmation).toBe(false);
  });

  it('resets a category to defaults via POST /settings/reset', async () => {
    const resetRes = await request(app)
      .post('/api/v1/settings/reset')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ category: 'attendance' });
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.data.settings.minimumAttendancePercentage).toBe(75);

    const attPolicy = await AttendancePolicy.findOne({ institutionId: instId }).lean();
    expect(attPolicy?.minimumAttendancePercentage).toBe(75);
  });

  it('blocks non-admin users from reading or modifying settings', async () => {
    expect((await request(app).get('/api/v1/settings?category=general').set('Authorization', `Bearer ${studentToken}`)).status).toBe(403);
    expect((await request(app).put('/api/v1/settings').set('Authorization', `Bearer ${studentToken}`).send({ category: 'general', settings: {} })).status).toBe(403);
    expect((await request(app).post('/api/v1/settings/reset').set('Authorization', `Bearer ${studentToken}`).send({ category: 'general' })).status).toBe(403);
  });
});
