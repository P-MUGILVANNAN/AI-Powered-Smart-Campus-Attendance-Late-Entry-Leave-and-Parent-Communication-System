import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app';
import { seedDatabase } from '../seeders/seedCore';
import { REPORT_TYPES } from '../controllers/reportController';
import { JOB_DEFINITIONS, runJobManually } from '../jobs/scheduler';
import { env } from '../config/env';
import {
  AcademicYear,
  Announcement,
  AttendanceRecord,
  AttendanceSession,
  Campus,
  Classroom,
  ContactEnquiry,
  CounsellingRecord,
  Department,
  Faculty,
  GateEntry,
  Holiday,
  Institution,
  LateEntry,
  LeaveApplication,
  Parent,
  ParentStudentLink,
  Period,
  Programme,
  Role,
  ScheduledJob,
  Section,
  Semester,
  Student,
  StudentEnrollment,
  StudentRiskAssessment,
  Subject,
  Timetable,
  User,
} from '../models';

async function getCounts() {
  return {
    Institution: await Institution.countDocuments(),
    Campus: await Campus.countDocuments(),
    Role: await Role.countDocuments(),
    User: await User.countDocuments(),
    Department: await Department.countDocuments(),
    Programme: await Programme.countDocuments(),
    AcademicYear: await AcademicYear.countDocuments(),
    Semester: await Semester.countDocuments(),
    Section: await Section.countDocuments(),
    Subject: await Subject.countDocuments(),
    Classroom: await Classroom.countDocuments(),
    Period: await Period.countDocuments(),
    Holiday: await Holiday.countDocuments(),
    Faculty: await Faculty.countDocuments(),
    Student: await Student.countDocuments(),
    Parent: await Parent.countDocuments(),
    ParentStudentLink: await ParentStudentLink.countDocuments(),
    StudentEnrollment: await StudentEnrollment.countDocuments(),
    Timetable: await Timetable.countDocuments(),
    AttendanceSession: await AttendanceSession.countDocuments(),
    AttendanceRecord: await AttendanceRecord.countDocuments(),
    GateEntry: await GateEntry.countDocuments(),
    LateEntry: await LateEntry.countDocuments(),
    LeaveApplication: await LeaveApplication.countDocuments(),
    CounsellingRecord: await CounsellingRecord.countDocuments(),
    StudentRiskAssessment: await StudentRiskAssessment.countDocuments(),
    Announcement: await Announcement.countDocuments(),
    ContactEnquiry: await ContactEnquiry.countDocuments(),
  };
}

async function main() {
  const dbPath = path.resolve(process.cwd(), '.dev-mongodb-data');
  if (fs.existsSync(dbPath)) {
    fs.rmSync(dbPath, { recursive: true, force: true });
  }
  fs.mkdirSync(dbPath, { recursive: true });

  // Phase 1: Start persistent wiredTiger mongod, run full 600-student seeder twice
  let mongod = await MongoMemoryServer.create({
    instance: { dbPath, storageEngine: 'wiredTiger' },
  });
  await mongoose.connect(mongod.getUri());

  console.log('--- RUNNING FULL 600-STUDENT SEEDER (RUN 1) ---');
  await seedDatabase({ studentCount: 600 });
  const countsRun1 = await getCounts();
  console.log('COUNTS_RUN_1:', JSON.stringify(countsRun1));

  console.log('--- RUNNING FULL 600-STUDENT SEEDER (RUN 2 - IDEMPOTENCY) ---');
  await seedDatabase({ studentCount: 600 });
  const countsRun2 = await getCounts();
  console.log('COUNTS_RUN_2:', JSON.stringify(countsRun2));

  for (const [k, v] of Object.entries(countsRun1)) {
    if ((countsRun2 as Record<string, number>)[k] !== v) {
      throw new Error(`Idempotency failed for ${k}: run1=${v}, run2=${(countsRun2 as Record<string, number>)[k]}`);
    }
  }
  console.log('IDEMPOTENCY_CHECK: PASS (All 28 collections identical across 2 runs)');

  // Stop mongod & mongoose to simulate full server restart
  await mongoose.disconnect();
  await mongod.stop();

  // Phase 2: Restart mongod on the exact same dbPath and verify persistence + all 25 reports + all 14 jobs
  mongod = await MongoMemoryServer.create({
    instance: { dbPath, storageEngine: 'wiredTiger' },
  });
  await mongoose.connect(mongod.getUri());
  const countsAfterRestart = await getCounts();
  if (countsAfterRestart.Student !== 600 || countsAfterRestart.ParentStudentLink !== 600) {
    throw new Error(`Restart persistence mismatch: ${JSON.stringify(countsAfterRestart)}`);
  }
  console.log('RESTART_PERSISTENCE_CHECK: PASS (600 students & 600 parent links persisted on disk)');

  const app = createApp();
  const loginRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ emailOrId: 'admin@campussync.example', password: env.DEMO_PASSWORD });
  const adminToken = loginRes.body.data.accessToken;

  // Verify all 25 reports & PDF/Excel/CSV exports
  const reportResults: Record<string, { rows: number; csv: number; xlsx: number; pdf: number }> = {};
  for (const rType of REPORT_TYPES) {
    const jsonRes = await request(app)
      .get(`/api/v1/reports/${rType}`)
      .set('Authorization', `Bearer ${adminToken}`);
    if (jsonRes.status !== 200 || !jsonRes.body.success) {
      throw new Error(`Report ${rType} failed: ${jsonRes.status}`);
    }

    const [csvRes, xlsxRes, pdfRes] = await Promise.all([
      request(app).get(`/api/v1/reports/${rType}/export?format=csv`).set('Authorization', `Bearer ${adminToken}`),
      request(app).get(`/api/v1/reports/${rType}/export?format=excel`).set('Authorization', `Bearer ${adminToken}`),
      request(app).get(`/api/v1/reports/${rType}/export?format=pdf`).set('Authorization', `Bearer ${adminToken}`),
    ]);

    if (csvRes.status !== 200 || xlsxRes.status !== 200 || pdfRes.status !== 200) {
      throw new Error(`Export failed for ${rType}`);
    }
    reportResults[rType] = {
      rows: jsonRes.body.data.rows.length,
      csv: csvRes.text.length,
      xlsx: (xlsxRes.body as Buffer).length,
      pdf: (pdfRes.body as Buffer).length,
    };
  }
  console.log('ALL_25_REPORTS_AND_EXPORTS_VERIFIED:', JSON.stringify(reportResults));

  // Verify all 14 background jobs
  const jobNames = Object.keys(JOB_DEFINITIONS);
  for (const jName of jobNames) {
    const res = await runJobManually(jName);
    if (!res || res.lastStatus !== 'SUCCESS') {
      throw new Error(`Job ${jName} did not succeed`);
    }
  }
  const jobLogsCount = await ScheduledJob.countDocuments({ lastStatus: 'SUCCESS' });
  console.log(`ALL_${jobNames.length}_JOBS_VERIFIED: PASS (Logged in DB: ${jobLogsCount})`);

  await mongoose.disconnect();
  await mongod.stop();
  fs.rmSync(dbPath, { recursive: true, force: true });
}

main().catch((err) => {
  console.error('VERIFY_FAILED:', err);
  process.exit(1);
});
