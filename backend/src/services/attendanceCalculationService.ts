import { Types } from 'mongoose';
import {
  AttendancePolicy,
  AttendanceRecord,
  AttendanceSession,
  IAttendancePolicy,
  Subject,
} from '../models';

export interface RecoveryCalculation {
  conductedPeriods: number;
  attendedPeriods: number;
  currentPercentage: number | null;
  targetPercentage: number;
  isBelowTarget: boolean;
  requiredConsecutivePeriods: number;
  maxCanMissPeriods: number;
  recoveryPossibleInRemaining: boolean | null;
}

export function calculateRecoveryMetrics(
  attendedPeriods: number,
  conductedPeriods: number,
  targetPercentage = 75,
  remainingScheduledPeriods?: number
): RecoveryCalculation {
  if (conductedPeriods <= 0) {
    return {
      conductedPeriods: 0,
      attendedPeriods: 0,
      currentPercentage: null,
      targetPercentage,
      isBelowTarget: false,
      requiredConsecutivePeriods: 0,
      maxCanMissPeriods: 0,
      recoveryPossibleInRemaining: null,
    };
  }

  const currentPercentage = Number(((attendedPeriods / conductedPeriods) * 100).toFixed(2));
  const target = targetPercentage / 100;
  const isBelowTarget = currentPercentage < targetPercentage;

  let requiredConsecutivePeriods = 0;
  let maxCanMissPeriods = 0;

  if (target >= 1) {
    requiredConsecutivePeriods = attendedPeriods < conductedPeriods ? Infinity : 0;
    maxCanMissPeriods = 0;
  } else if (isBelowTarget) {
    const raw = (target * conductedPeriods - attendedPeriods) / (1 - target);
    requiredConsecutivePeriods = Math.max(0, Math.ceil(raw));
  } else {
    // Max periods student can miss while keeping attended / (conducted + miss) >= target
    const rawMiss = (attendedPeriods - target * conductedPeriods) / target;
    maxCanMissPeriods = Math.max(0, Math.floor(rawMiss));
  }

  const recoveryPossibleInRemaining =
    remainingScheduledPeriods !== undefined && Number.isFinite(requiredConsecutivePeriods)
      ? requiredConsecutivePeriods <= remainingScheduledPeriods
      : null;

  return {
    conductedPeriods,
    attendedPeriods,
    currentPercentage,
    targetPercentage,
    isBelowTarget,
    requiredConsecutivePeriods: Number.isFinite(requiredConsecutivePeriods)
      ? requiredConsecutivePeriods
      : -1,
    maxCanMissPeriods,
    recoveryPossibleInRemaining,
  };
}

export async function getStudentAttendanceSummary(
  institutionId: string | Types.ObjectId,
  studentId: string | Types.ObjectId,
  semesterId?: string | Types.ObjectId
) {
  const policyDoc = await AttendancePolicy.findOne({ institutionId }).lean();
  const policy = {
    minimumAttendancePercentage: policyDoc?.minimumAttendancePercentage ?? 75,
    lateCountsAsPresent: policyDoc?.lateCountsAsPresent ?? true,
    lateWeight: policyDoc?.lateWeight ?? 1.0,
    approvedLeaveCountsAsAttended: policyDoc?.approvedLeaveCountsAsAttended ?? false,
    medicalLeaveCountsAsAttended: policyDoc?.medicalLeaveCountsAsAttended ?? true,
    onDutyCountsAsAttended: policyDoc?.onDutyCountsAsAttended ?? true,
    excludeExcusedFromDenominator: policyDoc?.excludeExcusedFromDenominator ?? true,
  };

  // Only include FINALIZED sessions
  const sessionFilter: Record<string, unknown> = {
    institutionId,
    status: 'FINALIZED',
  };
  if (semesterId) sessionFilter.semesterId = semesterId;

  const finalizedSessions = await AttendanceSession.find(sessionFilter).select('_id').lean();
  const finalizedSessionIds = finalizedSessions.map((s) => s._id);

  const records = await AttendanceRecord.find({
    institutionId,
    studentId,
    sessionId: { $in: finalizedSessionIds },
  })
    .populate('subjectId', 'name code attendanceRequirement subjectType')
    .lean();

  let totalConducted = 0;
  let totalAttended = 0;
  let presentCount = 0;
  let absentCount = 0;
  let lateCount = 0;
  let leaveCount = 0;
  let onDutyCount = 0;
  let medicalLeaveCount = 0;
  let excusedCount = 0;

  const subjectMap = new Map<
    string,
    {
      subjectId: string;
      subjectName: string;
      subjectCode: string;
      requiredPercentage: number;
      conducted: number;
      attended: number;
      present: number;
      absent: number;
      late: number;
      leave: number;
    }
  >();

  for (const rec of records) {
    const subj = rec.subjectId as unknown as {
      _id: Types.ObjectId;
      name: string;
      code: string;
      attendanceRequirement?: number;
    };
    const subjId = subj?._id?.toString() || 'unknown';
    if (!subjectMap.has(subjId)) {
      subjectMap.set(subjId, {
        subjectId: subjId,
        subjectName: subj?.name || 'Unknown Subject',
        subjectCode: subj?.code || 'N/A',
        requiredPercentage: subj?.attendanceRequirement ?? policy.minimumAttendancePercentage ?? 75,
        conducted: 0,
        attended: 0,
        present: 0,
        absent: 0,
        late: 0,
        leave: 0,
      });
    }
    const sEntry = subjectMap.get(subjId)!;

    if (rec.status === 'EXCUSED') {
      excusedCount++;
      if (policy.excludeExcusedFromDenominator) {
        continue;
      }
    }

    totalConducted++;
    sEntry.conducted++;

    switch (rec.status) {
      case 'PRESENT':
        presentCount++;
        totalAttended++;
        sEntry.present++;
        sEntry.attended++;
        break;
      case 'ABSENT':
        absentCount++;
        sEntry.absent++;
        break;
      case 'LATE':
        lateCount++;
        sEntry.late++;
        if (policy.lateCountsAsPresent) {
          const weight = policy.lateWeight ?? 1;
          totalAttended += weight;
          sEntry.attended += weight;
        }
        break;
      case 'APPROVED_LEAVE':
        leaveCount++;
        sEntry.leave++;
        if (policy.approvedLeaveCountsAsAttended) {
          totalAttended++;
          sEntry.attended++;
        }
        break;
      case 'MEDICAL_LEAVE':
        medicalLeaveCount++;
        sEntry.leave++;
        if (policy.medicalLeaveCountsAsAttended) {
          totalAttended++;
          sEntry.attended++;
        }
        break;
      case 'ON_DUTY':
        onDutyCount++;
        if (policy.onDutyCountsAsAttended) {
          totalAttended++;
          sEntry.attended++;
        }
        break;
      case 'EXCUSED':
        break;
    }
  }

  const targetPct = policy.minimumAttendancePercentage ?? 75;
  const overallRecovery = calculateRecoveryMetrics(totalAttended, totalConducted, targetPct);

  const subjectWise = Array.from(subjectMap.values()).map((s) => ({
    ...s,
    recovery: calculateRecoveryMetrics(s.attended, s.conducted, s.requiredPercentage),
  }));

  return {
    overall: {
      totalConducted,
      totalAttended: Number(totalAttended.toFixed(2)),
      percentage: overallRecovery.currentPercentage,
      requiredPercentage: targetPct,
      presentCount,
      absentCount,
      lateCount,
      leaveCount,
      onDutyCount,
      medicalLeaveCount,
      excusedCount,
      recovery: overallRecovery,
    },
    subjectWise,
  };
}

export async function getSectionAttendanceOverview(
  institutionId: string | Types.ObjectId,
  sectionId: string | Types.ObjectId,
  subjectId?: string | Types.ObjectId
) {
  const sessionFilter: Record<string, unknown> = {
    institutionId,
    sectionId,
    status: 'FINALIZED',
  };
  if (subjectId) sessionFilter.subjectId = subjectId;

  const sessions = await AttendanceSession.find(sessionFilter).select('_id').lean();
  const sessionIds = sessions.map((s) => s._id);

  if (sessionIds.length === 0) {
    return { conductedSessions: 0, averagePercentage: null };
  }

  const agg = await AttendanceRecord.aggregate([
    { $match: { sessionId: { $in: sessionIds } } },
    {
      $group: {
        _id: '$studentId',
        conducted: { $sum: 1 },
        attended: {
          $sum: {
            $cond: [{ $in: ['$status', ['PRESENT', 'LATE', 'ON_DUTY', 'MEDICAL_LEAVE']] }, 1, 0],
          },
        },
      },
    },
  ]);

  if (agg.length === 0) return { conductedSessions: sessions.length, averagePercentage: null };
  const totalConducted = agg.reduce((acc, r) => acc + r.conducted, 0);
  const totalAttended = agg.reduce((acc, r) => acc + r.attended, 0);

  return {
    conductedSessions: sessions.length,
    averagePercentage: totalConducted > 0 ? Number(((totalAttended / totalConducted) * 100).toFixed(2)) : null,
  };
}

export async function getSubjectByIdSafe(subjectId: string) {
  return Subject.findById(subjectId).lean();
}
