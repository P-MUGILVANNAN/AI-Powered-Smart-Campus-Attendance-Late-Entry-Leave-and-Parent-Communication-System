import axios from 'axios';
import { env } from '../config/env';
import {
  AIRecommendation,
  AttendancePrediction,
  LateEntry,
  LeaveApplication,
  Student,
  StudentRiskAssessment,
} from '../models';
import { getStudentAttendanceSummary } from '../services/attendanceCalculationService';

export interface AiSeedReport {
  eligibleStudentsProcessed: number;
  successfulPredictions: number;
  insufficientDataStudents: number;
  failedPredictions: number;
  riskCategoryDistribution: Record<string, number>;
  aiRecommendationCount: number;
  modelVersion: string;
}

const aiClient = axios.create({
  baseURL: env.AI_SERVICE_URL,
  timeout: 10000,
  headers: { 'x-ai-service-secret': env.AI_SERVICE_SECRET },
});

export async function seedAiPredictions(): Promise<AiSeedReport> {
  const health = await aiClient.get('/health');
  if (!health.data?.models_ready) {
    throw new Error('AI service is reachable but models are not trained/ready');
  }

  const students = await Student.find({ accountStatus: 'active' }).lean();
  const report: AiSeedReport = {
    eligibleStudentsProcessed: students.length,
    successfulPredictions: 0,
    insufficientDataStudents: 0,
    failedPredictions: 0,
    riskCategoryDistribution: {},
    aiRecommendationCount: 0,
    modelVersion: '1.0.0',
  };

  for (const student of students) {
    try {
      const [summary, lateCount, leaveCount] = await Promise.all([
        getStudentAttendanceSummary(student.institutionId, student._id, student.semesterId),
        LateEntry.countDocuments({ studentId: student._id }),
        LeaveApplication.countDocuments({ studentId: student._id, status: 'APPROVED' }),
      ]);

      const conducted = summary.overall.totalConducted;
      const attended = summary.overall.totalAttended;
      const currentPct = summary.overall.percentage ?? 0;

      if (conducted < 5) {
        report.insufficientDataStudents++;
        continue;
      }

      const lowestSubject = [...summary.subjectWise].sort(
        (a, b) => (a.recovery.currentPercentage ?? 100) - (b.recovery.currentPercentage ?? 100)
      )[0]?.subjectName;

      const featurePayload = {
        student_id: student._id.toString(),
        current_attendance_pct: currentPct,
        total_conducted: conducted,
        total_attended: attended,
        total_absent: summary.overall.absentCount,
        recent_7d_pct: currentPct,
        recent_14d_pct: currentPct,
        recent_30d_pct: currentPct,
        late_arrivals: lateCount,
        approved_leave_days: leaveCount,
        consecutive_absences: 0,
        remaining_periods: 30,
        required_pct: summary.overall.requiredPercentage,
        lowest_subject: lowestSubject,
      };

      const [riskRes, futureRes, recRes] = await Promise.all([
        aiClient.post('/predict/attendance-risk', featurePayload),
        aiClient.post('/predict/future-attendance', featurePayload),
        aiClient.post('/recommendations', featurePayload),
      ]);

      const riskData = riskRes.data;
      const futureData = futureRes.data;
      const recs: {
        problem: string;
        supporting_stats: Record<string, unknown>;
        recommended_action: string;
        expected_improvement: string;
        priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
      }[] = recRes.data?.recommendations || [];

      report.modelVersion = riskData.model_version || '1.0.0';

      await StudentRiskAssessment.findOneAndUpdate(
        { studentId: student._id, semesterId: student.semesterId },
        {
          $set: {
            institutionId: student.institutionId,
            departmentId: student.departmentId,
            riskCategory: riskData.risk_category,
            shortageProbability: riskData.shortage_probability,
            currentAttendancePercentage: currentPct,
            contributingFactors: riskData.contributing_factors || [],
            recommendedActions: riskData.recommended_actions || [],
            modelVersion: report.modelVersion,
            assessedAt: new Date(),
          },
        },
        { upsert: true, new: true }
      );

      await AttendancePrediction.findOneAndUpdate(
        { studentId: student._id, semesterId: student.semesterId },
        {
          $set: {
            institutionId: student.institutionId,
            currentAttendance: currentPct,
            predicted7Days: futureData.predicted_7_days,
            predicted30Days: futureData.predicted_30_days,
            predictedEndOfSemester: futureData.predicted_end_of_semester,
            trend: futureData.trend,
            expectedShortage: futureData.expected_shortage,
            uncertaintyMargin: futureData.uncertainty_margin || 0,
            modelVersion: futureData.model_version || report.modelVersion,
            predictedAt: new Date(),
          },
        },
        { upsert: true, new: true }
      );

      await AIRecommendation.deleteMany({ studentId: student._id });
      if (recs.length > 0) {
        await AIRecommendation.insertMany(
          recs.map((r) => ({
            institutionId: student.institutionId,
            studentId: student._id,
            problem: r.problem,
            supportingStats: r.supporting_stats || {},
            recommendedAction: r.recommended_action,
            expectedImprovement: r.expected_improvement,
            priority: r.priority || 'MEDIUM',
            generatedAt: new Date(),
          }))
        );
        report.aiRecommendationCount += recs.length;
      }

      report.riskCategoryDistribution[riskData.risk_category] =
        (report.riskCategoryDistribution[riskData.risk_category] || 0) + 1;
      report.successfulPredictions++;
    } catch {
      report.failedPredictions++;
    }
  }

  return report;
}
