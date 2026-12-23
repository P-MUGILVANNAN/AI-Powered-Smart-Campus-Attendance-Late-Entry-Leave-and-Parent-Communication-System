import { Request, Response } from 'express';
import axios from 'axios';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/ApiResponse';
import { ApiError } from '../utils/ApiError';
import { env } from '../config/env';
import {
  AIRecommendation,
  AnomalyAlert,
  AttendancePrediction,
  AttendanceRecord,
  AttendanceSession,
  Faculty,
  GateEntry,
  LateEntry,
  LeaveApplication,
  ModelVersion,
  Parent,
  ParentStudentLink,
  Student,
  StudentRiskAssessment,
  Timetable,
} from '../models';
import { getStudentAttendanceSummary } from '../services/attendanceCalculationService';

const aiClient = axios.create({
  baseURL: env.AI_SERVICE_URL,
  timeout: 8000,
  headers: {
    'x-ai-service-secret': env.AI_SERVICE_SECRET,
  },
});

export const getAiStatus = asyncHandler(async (_req: Request, res: Response) => {
  try {
    const [healthRes, modelsRes] = await Promise.all([
      aiClient.get('/health'),
      aiClient.get('/models/status'),
    ]);
    return sendSuccess(
      res,
      {
        available: true,
        health: healthRes.data,
        models: modelsRes.data,
      },
      'AI service status retrieved'
    );
  } catch {
    return sendSuccess(
      res,
      {
        available: false,
        message: 'AI service is currently unavailable. Deterministic calculations remain active.',
      },
      'AI service unavailable (graceful degradation)'
    );
  }
});

export const getModelMetrics = asyncHandler(async (_req: Request, res: Response) => {
  try {
    const response = await aiClient.get('/models/metrics');
    return sendSuccess(res, response.data, 'Model evaluation metrics retrieved');
  } catch {
    const stored = await ModelVersion.find({ isActive: true }).lean();
    return sendSuccess(res, { stored, liveAvailable: false }, 'Cached model metrics retrieved');
  }
});

export const predictStudentInsights = asyncHandler(async (req: Request, res: Response) => {
  const { studentId } = req.params;
  const student = await Student.findById(studentId);
  if (!student) throw ApiError.notFound('Student not found');

  if (req.user?.role === 'STUDENT' && student.userId.toString() !== req.user.userId) {
    throw ApiError.forbidden('Access denied');
  }

  const [summary, lateCount, leaveCount] = await Promise.all([
    getStudentAttendanceSummary(student.institutionId, student._id, student.semesterId),
    LateEntry.countDocuments({ studentId: student._id }),
    LeaveApplication.countDocuments({ studentId: student._id, status: 'APPROVED' }),
  ]);

  const conducted = summary.overall.totalConducted;
  const attended = summary.overall.totalAttended;
  const currentPct = summary.overall.percentage ?? 0;

  if (conducted < 5) {
    return sendSuccess(
      res,
      {
        insufficientData: true,
        message: 'Insufficient attendance history for ML prediction (minimum 5 conducted periods required).',
        deterministicSummary: summary,
      },
      'Insufficient data for ML prediction'
    );
  }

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
  };

  try {
    const [riskRes, futureRes, recRes] = await Promise.all([
      aiClient.post('/predict/attendance-risk', featurePayload),
      aiClient.post('/predict/future-attendance', featurePayload),
      aiClient.post('/recommendations', {
        ...featurePayload,
        required_pct: summary.overall.requiredPercentage,
        lowest_subject: summary.subjectWise.sort(
          (a, b) => (a.recovery.currentPercentage ?? 100) - (b.recovery.currentPercentage ?? 100)
        )[0]?.subjectName,
      }),
    ]);

    const riskData = riskRes.data;
    const futureData = futureRes.data;
    const recData = recRes.data;

    await StudentRiskAssessment.create({
      institutionId: student.institutionId,
      studentId: student._id,
      departmentId: student.departmentId,
      semesterId: student.semesterId,
      riskCategory: riskData.risk_category,
      shortageProbability: riskData.shortage_probability,
      currentAttendancePercentage: currentPct,
      contributingFactors: riskData.contributing_factors || [],
      recommendedActions: riskData.recommended_actions || [],
      modelVersion: riskData.model_version || '1.0.0',
    });

    await AttendancePrediction.create({
      institutionId: student.institutionId,
      studentId: student._id,
      semesterId: student.semesterId,
      currentAttendance: currentPct,
      predicted7Days: futureData.predicted_7_days,
      predicted30Days: futureData.predicted_30_days,
      predictedEndOfSemester: futureData.predicted_end_of_semester,
      trend: futureData.trend,
      expectedShortage: futureData.expected_shortage,
      uncertaintyMargin: futureData.uncertainty_margin || 0,
      modelVersion: futureData.model_version || '1.0.0',
    });

    return sendSuccess(
      res,
      {
        insufficientData: false,
        aiAvailable: true,
        risk: riskData,
        prediction: futureData,
        recommendations: recData.recommendations || [],
        deterministicSummary: summary,
      },
      'AI insights generated'
    );
  } catch {
    return sendSuccess(
      res,
      {
        aiAvailable: false,
        message: 'AI service unavailable. Showing deterministic attendance summary.',
        deterministicSummary: summary,
      },
      'Deterministic summary retrieved (AI service offline)'
    );
  }
});

export const askAssistant = asyncHandler(async (req: Request, res: Response) => {
  const { query } = req.body;
  if (!query || typeof query !== 'string') {
    throw ApiError.badRequest('query is required');
  }

  // Gather role-authorized context for the assistant
  const context: Record<string, unknown> = {
    role: req.user?.role,
    fullName: req.user?.fullName,
  };

  if (req.user?.role === 'STUDENT') {
    const stu = await Student.findOne({ userId: req.user.userId });
    if (stu) {
      const days = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
      const todayCode = days[new Date().getDay()];
      const [summary, lateCount, pendingLeaves, latestPred, tt] = await Promise.all([
        getStudentAttendanceSummary(stu.institutionId, stu._id, stu.semesterId),
        LateEntry.countDocuments({ studentId: stu._id }),
        LeaveApplication.countDocuments({
          studentId: stu._id,
          status: { $in: ['PENDING_PARENT', 'PENDING_ADVISOR', 'PENDING_HOD'] },
        }),
        AttendancePrediction.findOne({ studentId: stu._id }).sort({ predictedAt: -1 }).lean(),
        Timetable.find({ sectionId: stu.sectionId, semesterId: stu.semesterId, dayOfWeek: todayCode, status: 'active' })
          .populate('subjectId', 'name')
          .sort({ periodNumber: 1 })
          .lean(),
      ]);
      context.studentSummary = summary;
      context.lateCount = lateCount;
      context.pendingLeaves = pendingLeaves;
      context.latestPrediction = latestPred;
      context.todayClasses = tt.map((t) => ({
        periodNumber: t.periodNumber,
        subject: (t.subjectId as { name?: string })?.name || 'Class',
      }));
    }
  } else if (req.user?.role === 'PARENT') {
    const parent = await Parent.findOne({ userId: req.user.userId });
    if (parent) {
      const link = await ParentStudentLink.findOne({ parentId: parent._id }).populate('studentId');
      if (link?.studentId) {
        const stu = link.studentId as unknown as {
          _id: string;
          institutionId: string;
          semesterId: string;
          fullName: string;
        };
        const todayStr = new Date().toISOString().split('T')[0];
        const [summary, lateToday, latestGate, pendingLeaves] = await Promise.all([
          getStudentAttendanceSummary(stu.institutionId, stu._id, stu.semesterId),
          LateEntry.countDocuments({ studentId: stu._id, dateString: todayStr }),
          GateEntry.findOne({ studentId: stu._id, dateString: todayStr, entryType: 'ENTRY' })
            .sort({ timestamp: -1 })
            .lean(),
          LeaveApplication.countDocuments({
            studentId: stu._id,
            status: { $in: ['PENDING_PARENT', 'PENDING_ADVISOR', 'PENDING_HOD'] },
          }),
        ]);
        context.childName = stu.fullName;
        context.studentSummary = summary;
        context.childLateToday = lateToday;
        context.childLatestGateEntry = latestGate
          ? new Date(latestGate.timestamp).toLocaleTimeString()
          : null;
        context.pendingLeaves = pendingLeaves;
      }
    }
  } else if (['FACULTY', 'CLASS_ADVISOR', 'HOD', 'COLLEGE_ADMIN', 'SUPER_ADMIN'].includes(req.user?.role || '')) {
    const todayStr = new Date().toISOString().split('T')[0];
    const instFilter = req.user?.institutionId ? { institutionId: req.user.institutionId } : {};
    const fac = await Faculty.findOne({ userId: req.user?.userId });
    const [todayAbsentCount, pendingLeaveApprovals, pendingSessionsCount, repeatedLateCount, deptAgg] =
      await Promise.all([
        AttendanceRecord.countDocuments({ ...instFilter, dateString: todayStr, status: 'ABSENT' }),
        LeaveApplication.countDocuments({
          ...instFilter,
          status: { $in: ['PENDING_ADVISOR', 'PENDING_HOD'] },
        }),
        fac
          ? AttendanceSession.countDocuments({ facultyId: fac._id, status: { $in: ['DRAFT', 'ACTIVE', 'SUBMITTED'] } })
          : AttendanceSession.countDocuments({ ...instFilter, status: { $in: ['DRAFT', 'ACTIVE'] } }),
        LateEntry.countDocuments({ ...instFilter, monthlyCountAtTime: { $gte: 3 } }),
        AttendanceRecord.aggregate([
          { $match: instFilter },
          {
            $group: {
              _id: '$departmentId',
              total: { $sum: 1 },
              attended: {
                $sum: {
                  $cond: [{ $in: ['$status', ['PRESENT', 'LATE', 'ON_DUTY', 'MEDICAL_LEAVE']] }, 1, 0],
                },
              },
            },
          },
          { $lookup: { from: 'departments', localField: '_id', foreignField: '_id', as: 'dept' } },
          { $unwind: { path: '$dept', preserveNullAndEmptyArrays: true } },
          {
            $project: {
              departmentCode: { $ifNull: ['$dept.code', 'N/A'] },
              percentage: {
                $cond: [
                  { $gt: ['$total', 0] },
                  { $round: [{ $multiply: [{ $divide: ['$attended', '$total'] }, 100] }, 1] },
                  0,
                ],
              },
            },
          },
        ]),
      ]);
    context.todayAbsentCount = todayAbsentCount;
    context.pendingLeaveApprovals = pendingLeaveApprovals;
    context.pendingSessionsCount = pendingSessionsCount;
    context.repeatedLateCount = repeatedLateCount;
    context.departmentComparison = deptAgg;
    context.lowAttendanceCount = await StudentRiskAssessment.countDocuments({
      ...instFilter,
      riskCategory: { $in: ['High Risk', 'Critical Risk'] },
    });
  }

  try {
    const response = await aiClient.post('/assistant/intent', {
      query,
      role: req.user?.role,
      context,
    });
    return sendSuccess(res, response.data, 'Assistant response generated');
  } catch {
    // Graceful local deterministic fallback if AI service is down
    return sendSuccess(
      res,
      {
        intent: 'FALLBACK',
        answer:
          'Campus AI Assistant is currently in offline fallback mode. You can view your exact attendance percentages, recovery periods, and leave status directly on your dashboard.',
        confidence: 1.0,
      },
      'Assistant fallback response'
    );
  }
});

export const listAnomalies = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> = {};
  if (req.user?.role !== 'SUPER_ADMIN') filter.institutionId = req.user?.institutionId;
  if (req.query.status) filter.status = req.query.status;

  const alerts = await AnomalyAlert.find(filter)
    .populate('studentId', 'fullName registerNumber')
    .sort({ detectedAt: -1 })
    .limit(50)
    .lean();
  return sendSuccess(res, alerts, 'Anomaly alerts retrieved');
});

export const listRecommendations = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> = { isDismissed: false };
  if (req.user?.role === 'STUDENT') {
    const stu = await Student.findOne({ userId: req.user.userId });
    if (stu) filter.studentId = stu._id;
  } else if (req.query.studentId) {
    filter.studentId = req.query.studentId;
  }

  const recs = await AIRecommendation.find(filter).sort({ generatedAt: -1 }).limit(20).lean();
  return sendSuccess(res, recs, 'AI recommendations retrieved');
});
