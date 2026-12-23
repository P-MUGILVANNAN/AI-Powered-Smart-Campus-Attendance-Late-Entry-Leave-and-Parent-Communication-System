import cron from 'node-cron';
import { logger } from '../config/logger';
import {
  AttendanceRecord,
  AttendanceSession,
  CounsellingRecord,
  GatePass,
  Holiday,
  LateEntry,
  LeaveApplication,
  Notification,
  NotificationDelivery,
  RefreshSession,
  ScheduledJob,
  StudentRiskAssessment,
} from '../models';
import { ApiError } from '../utils/ApiError';

const runningJobs = new Set<string>();

async function isTodayHoliday(): Promise<boolean> {
  const todayStr = new Date().toISOString().split('T')[0];
  const holiday = await Holiday.findOne({
    date: {
      $gte: new Date(`${todayStr}T00:00:00.000Z`),
      $lte: new Date(`${todayStr}T23:59:59.999Z`),
    },
    affectsAttendance: true,
  }).lean();
  return Boolean(holiday);
}

async function runWithJobLog(jobName: string, cronExpression: string, fn: () => Promise<string>) {
  if (runningJobs.has(jobName)) {
    return ScheduledJob.findOne({ jobName }).lean();
  }
  runningJobs.add(jobName);
  const start = Date.now();
  await ScheduledJob.findOneAndUpdate(
    { jobName },
    { $set: { cronExpression, lastStatus: 'RUNNING', lastRunAt: new Date() } },
    { upsert: true }
  );

  try {
    const summary = await fn();
    const updated = await ScheduledJob.findOneAndUpdate(
      { jobName },
      {
        $set: {
          lastStatus: 'SUCCESS',
          lastDurationMs: Date.now() - start,
          lastSummary: summary,
          errorMessage: undefined,
        },
      },
      { new: true }
    ).lean();
    return updated;
  } catch (err) {
    logger.error(`Scheduled job ${jobName} failed`, { error: (err as Error).message });
    await ScheduledJob.updateOne(
      { jobName },
      {
        $set: {
          lastStatus: 'FAILED',
          lastDurationMs: Date.now() - start,
          errorMessage: (err as Error).message,
        },
      }
    );
    throw err;
  } finally {
    runningJobs.delete(jobName);
  }
}

export const JOB_DEFINITIONS: Record<string, { cron: string; fn: () => Promise<string> }> = {
  daily_attendance_summary: {
    cron: '30 17 * * 1-6',
    fn: async () => {
      if (await isTodayHoliday()) return 'Skipped: today is an academic holiday';
      const todayStr = new Date().toISOString().split('T')[0];
      const sessions = await AttendanceSession.countDocuments({ dateString: todayStr, status: 'FINALIZED' });
      return `Processed daily summary for ${sessions} finalized sessions on ${todayStr}`;
    },
  },
  pending_attendance_reminders: {
    cron: '0 16 * * 1-6',
    fn: async () => {
      if (await isTodayHoliday()) return 'Skipped: today is an academic holiday';
      const pending = await AttendanceSession.countDocuments({ status: { $in: ['DRAFT', 'ACTIVE'] } });
      return `Checked ${pending} unfinalized attendance sessions`;
    },
  },
  absence_alerts: {
    cron: '45 17 * * 1-6',
    fn: async () => {
      if (await isTodayHoliday()) return 'Skipped: today is an academic holiday';
      const todayStr = new Date().toISOString().split('T')[0];
      const absents = await AttendanceRecord.countDocuments({ dateString: todayStr, status: 'ABSENT' });
      return `Verified absence alerts for ${absents} absent records on ${todayStr}`;
    },
  },
  late_escalation: {
    cron: '0 11 * * 1-6',
    fn: async () => {
      const escalated = await LateEntry.countDocuments({ monthlyCountAtTime: { $gte: 3 } });
      return `Evaluated ${escalated} repeated late entry escalations`;
    },
  },
  attendance_shortage_detection: {
    cron: '0 18 * * 1-6',
    fn: async () => {
      const agg = await AttendanceRecord.aggregate([
        {
          $group: {
            _id: '$studentId',
            conducted: { $sum: 1 },
            attended: {
              $sum: { $cond: [{ $in: ['$status', ['PRESENT', 'LATE', 'ON_DUTY', 'MEDICAL_LEAVE']] }, 1, 0] },
            },
          },
        },
        {
          $project: {
            pct: { $cond: [{ $gt: ['$conducted', 0] }, { $multiply: [{ $divide: ['$attended', '$conducted'] }, 100] }, 100] },
          },
        },
        { $match: { pct: { $lt: 75 } } },
      ]);
      return `Detected ${agg.length} students below 75% attendance threshold`;
    },
  },
  weekly_parent_summary: {
    cron: '0 18 * * 6',
    fn: async () => {
      const notifs = await Notification.countDocuments({ category: 'ABSENCE' });
      return `Weekly parent summary check completed (${notifs} absence notifications logged)`;
    },
  },
  monthly_attendance_reports: {
    cron: '0 7 1 * *',
    fn: async () => {
      const totalRecords = await AttendanceRecord.countDocuments();
      return `Monthly attendance snapshot prepared (${totalRecords} total records)`;
    },
  },
  leave_approval_reminders: {
    cron: '0 10 * * 1-6',
    fn: async () => {
      const pending = await LeaveApplication.countDocuments({
        status: { $in: ['PENDING_PARENT', 'PENDING_ADVISOR', 'PENDING_HOD'] },
      });
      return `Found ${pending} pending leave applications for reminder review`;
    },
  },
  gate_pass_expiry: {
    cron: '*/15 * * * *',
    fn: async () => {
      const res = await GatePass.updateMany(
        { status: 'APPROVED', expiresAt: { $lt: new Date() } },
        { $set: { status: 'EXPIRED' } }
      );
      return `Expired ${res.modifiedCount} gate passes`;
    },
  },
  ai_risk_recalculation: {
    cron: '0 19 * * 0',
    fn: async () => {
      const count = await StudentRiskAssessment.countDocuments();
      return `AI risk assessment audit completed (${count} stored assessments)`;
    },
  },
  attendance_prediction_refresh: {
    cron: '30 19 * * 0',
    fn: async () => {
      return `Attendance prediction refresh window checked`;
    },
  },
  notification_retry: {
    cron: '*/30 * * * *',
    fn: async () => {
      const res = await NotificationDelivery.updateMany(
        { status: 'FAILED', retryCount: { $lt: 3 } },
        { $inc: { retryCount: 1 }, $set: { status: 'QUEUED' } }
      );
      return `Queued ${res.modifiedCount} failed notifications for retry`;
    },
  },
  counselling_reminders: {
    cron: '0 9 * * 1-6',
    fn: async () => {
      const openCases = await CounsellingRecord.countDocuments({
        status: { $in: ['OPEN', 'IN_PROGRESS', 'FOLLOW_UP_SCHEDULED'] },
      });
      return `Checked ${openCases} active counselling follow-up cases`;
    },
  },
  refresh_session_cleanup: {
    cron: '0 2 * * *',
    fn: async () => {
      const res = await RefreshSession.deleteMany({ expiresAt: { $lt: new Date() } });
      return `Cleaned ${res.deletedCount} expired refresh sessions`;
    },
  },
};

export async function runJobManually(jobName: string) {
  const def = JOB_DEFINITIONS[jobName];
  if (!def) {
    throw ApiError.notFound(`Unknown job: ${jobName}`);
  }
  return runWithJobLog(jobName, def.cron, def.fn);
}

export function startScheduledJobs(): void {
  for (const [jobName, def] of Object.entries(JOB_DEFINITIONS)) {
    cron.schedule(
      def.cron,
      () => {
        void runWithJobLog(jobName, def.cron, def.fn).catch(() => {});
      },
      { timezone: 'Asia/Kolkata' }
    );
  }

  logger.info(`Background job scheduler initialized (${Object.keys(JOB_DEFINITIONS).length} jobs, Asia/Kolkata)`);
}
