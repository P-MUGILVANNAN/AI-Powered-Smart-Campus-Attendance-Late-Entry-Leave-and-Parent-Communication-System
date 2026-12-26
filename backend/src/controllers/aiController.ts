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
  ClassAdvisorAssignment,
  Faculty,
  FacultyAssignment,
  GateEntry,
  IStudent,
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

async function assertCanAccessStudentAi(req: Request, student: IStudent): Promise<void> {
  if (!req.user) throw ApiError.unauthorized();

  if (req.user.role === 'SUPER_ADMIN') return;

  if (student.institutionId.toString() !== req.user.institutionId) {
    throw ApiError.forbidden('Access denied to student from another institution');
  }

  if (req.user.role === 'COLLEGE_ADMIN') return;

  if (req.user.role === 'STUDENT') {
    if (student.userId.toString() !== req.user.userId) {
      throw ApiError.forbidden('Students can only access their own AI analytics');
    }
    return;
  }

  if (req.user.role === 'PARENT') {
    const parent = await Parent.findOne({ userId: req.user.userId }).lean();
    if (!parent) throw ApiError.forbidden('Parent profile not found');
    const link = await ParentStudentLink.findOne({ parentId: parent._id, studentId: student._id }).lean();
    if (!link) throw ApiError.forbidden('You can only access your linked student analytics');
    return;
  }

  if (req.user.role === 'HOD') {
    const faculty = await Faculty.findOne({ userId: req.user.userId }).lean();
    if (!faculty || student.departmentId.toString() !== faculty.departmentId.toString()) {
      throw ApiError.forbidden('HOD can only access students in their department');
    }
    return;
  }

  if (req.user.role === 'FACULTY' || req.user.role === 'CLASS_ADVISOR') {
    const faculty = await Faculty.findOne({ userId: req.user.userId }).lean();
    if (!faculty) throw ApiError.forbidden('Faculty profile not found');
    const [subAssigns, advAssigns] = await Promise.all([
      FacultyAssignment.find({ facultyId: faculty._id, status: 'active' }).distinct('sectionId'),
      ClassAdvisorAssignment.find({ facultyId: faculty._id, status: 'active' }).distinct('sectionId'),
    ]);
    const allowedSections = new Set([...subAssigns.map(String), ...advAssigns.map(String)]);
    if (!allowedSections.has(student.sectionId.toString())) {
      throw ApiError.forbidden('You can only access AI analytics for students in your assigned classes');
    }
    return;
  }

  throw ApiError.forbidden('Your role is not authorized to access student AI analytics');
}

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

  await assertCanAccessStudentAi(req, student);

  const [summary, lateCount, leaveCount, existingRisk, existingPred, existingRecs] = await Promise.all([
    getStudentAttendanceSummary(student.institutionId, student._id, student.semesterId),
    LateEntry.countDocuments({ studentId: student._id }),
    LeaveApplication.countDocuments({ studentId: student._id, status: 'APPROVED' }),
    StudentRiskAssessment.findOne({ studentId: student._id }).sort({ assessedAt: -1 }).lean(),
    AttendancePrediction.findOne({ studentId: student._id }).sort({ predictedAt: -1 }).lean(),
    AIRecommendation.find({ studentId: student._id, isDismissed: false }).sort({ generatedAt: -1 }).limit(10).lean(),
  ]);

  const conducted = summary.overall.totalConducted;
  const attended = summary.overall.totalAttended;
  const currentPct = summary.overall.percentage ?? 0;

  if (conducted < 5) {
    return sendSuccess(
      res,
      {
        insufficientData: true,
        aiAvailable: true,
        message: 'Insufficient attendance history for ML prediction (minimum 5 conducted periods required).',
        deterministicSummary: summary,
        historicalRisk: existingRisk,
        historicalPrediction: existingPred,
        historicalRecommendations: existingRecs,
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
        lowest_subject: [...summary.subjectWise].sort(
          (a, b) => (a.recovery.currentPercentage ?? 100) - (b.recovery.currentPercentage ?? 100)
        )[0]?.subjectName,
      }),
    ]);

    const riskData = riskRes.data;
    const futureData = futureRes.data;
    const recData = recRes.data;
    const recsList: Array<{
      problem?: string;
      supporting_stats?: Record<string, unknown>;
      recommended_action?: string;
      expected_improvement?: string;
      priority?: string;
    }> = Array.isArray(recData?.recommendations) ? recData.recommendations : [];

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

    if (recsList.length > 0) {
      await AIRecommendation.updateMany(
        { studentId: student._id, isDismissed: false },
        { $set: { isDismissed: true } }
      );
      await AIRecommendation.insertMany(
        recsList.map((rec) => ({
          institutionId: student.institutionId,
          studentId: student._id,
          problem: rec.problem || 'Attendance Optimization',
          supportingStats: rec.supporting_stats || {},
          recommendedAction: rec.recommended_action || 'Maintain regular class attendance.',
          expectedImprovement: rec.expected_improvement || 'Improves semester attendance eligibility.',
          priority: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(String(rec.priority).toUpperCase())
            ? String(rec.priority).toUpperCase()
            : 'MEDIUM',
          isDismissed: false,
        }))
      );
    }

    return sendSuccess(
      res,
      {
        insufficientData: false,
        aiAvailable: true,
        risk: riskData,
        prediction: futureData,
        recommendations: recsList,
        deterministicSummary: summary,
      },
      'AI insights generated'
    );
  } catch {
    return sendSuccess(
      res,
      {
        aiAvailable: false,
        message: 'ML service is temporarily unavailable. Showing available historical analytics.',
        deterministicSummary: summary,
        historicalRisk: existingRisk,
        historicalPrediction: existingPred,
        historicalRecommendations: existingRecs,
      },
      'Historical analytics retrieved (ML service offline)'
    );
  }
});

export const getMyStudentInsights = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw ApiError.unauthorized();

  let student: IStudent | null = null;
  if (req.user.role === 'STUDENT') {
    student = await Student.findOne({ userId: req.user.userId });
  } else if (typeof req.query.studentId === 'string' && req.query.studentId) {
    student = await Student.findById(req.query.studentId);
    if (student) await assertCanAccessStudentAi(req, student);
  } else {
    throw ApiError.badRequest('studentId is required');
  }

  if (!student) {
    return sendSuccess(
      res,
      {
        hasData: false,
        aiAvailable: false,
        message: 'No student profile found for this account.',
      },
      'No student profile found'
    );
  }

  const [summary, lateCount, leaveCount, latestRisk, latestPrediction, recommendations] = await Promise.all([
    getStudentAttendanceSummary(student.institutionId, student._id, student.semesterId),
    LateEntry.countDocuments({ studentId: student._id }),
    LeaveApplication.countDocuments({ studentId: student._id, status: 'APPROVED' }),
    StudentRiskAssessment.findOne({ studentId: student._id }).sort({ assessedAt: -1 }).lean(),
    AttendancePrediction.findOne({ studentId: student._id }).sort({ predictedAt: -1 }).lean(),
    AIRecommendation.find({ studentId: student._id, isDismissed: false }).sort({ generatedAt: -1 }).limit(10).lean(),
  ]);

  const conducted = summary.overall.totalConducted;
  const currentPct = summary.overall.percentage ?? 0;
  const hasHistorical = Boolean(latestRisk || latestPrediction || recommendations.length > 0);
  const hasData = conducted > 0 || hasHistorical;

  if (!hasData) {
    return sendSuccess(
      res,
      {
        hasData: false,
        insufficientData: true,
        aiAvailable: true,
        student: {
          _id: student._id,
          fullName: student.fullName,
          registerNumber: student.registerNumber,
        },
        deterministicSummary: summary,
        lateCount,
        leaveCount,
        risk: null,
        prediction: null,
        recommendations: [],
        message: 'No analytics data available yet. Attendance records are required to generate AI insights.',
      },
      'No analytics data available yet'
    );
  }

  // Try live ML prediction when enough attendance exists and no recent assessment is stored (or refresh=true)
  let risk: unknown = latestRisk;
  let prediction: unknown = latestPrediction;
  let recs: unknown[] = recommendations;
  let aiAvailable = true;
  let mlMessage = '';

  const shouldRunLive = conducted >= 5 && (!latestRisk || !latestPrediction || req.query.refresh === 'true');
  if (shouldRunLive) {
    const featurePayload = {
      student_id: student._id.toString(),
      current_attendance_pct: currentPct,
      total_conducted: conducted,
      total_attended: summary.overall.totalAttended,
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
          lowest_subject: [...summary.subjectWise].sort(
            (a, b) => (a.recovery.currentPercentage ?? 100) - (b.recovery.currentPercentage ?? 100)
          )[0]?.subjectName,
        }),
      ]);

      const riskData = riskRes.data;
      const futureData = futureRes.data;
      const recsList = Array.isArray(recRes.data?.recommendations) ? recRes.data.recommendations : [];

      risk = await StudentRiskAssessment.create({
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

      prediction = await AttendancePrediction.create({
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

      if (recsList.length > 0) {
        await AIRecommendation.updateMany(
          { studentId: student._id, isDismissed: false },
          { $set: { isDismissed: true } }
        );
        recs = await AIRecommendation.insertMany(
          recsList.map((rec: any) => ({
            institutionId: student!.institutionId,
            studentId: student!._id,
            problem: rec.problem || 'Attendance Optimization',
            supportingStats: rec.supporting_stats || {},
            recommendedAction: rec.recommended_action || 'Maintain regular class attendance.',
            expectedImprovement: rec.expected_improvement || 'Improves semester attendance eligibility.',
            priority: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(String(rec.priority).toUpperCase())
              ? String(rec.priority).toUpperCase()
              : 'MEDIUM',
            isDismissed: false,
          }))
        );
      }
    } catch {
      aiAvailable = false;
      mlMessage = 'ML predictions are temporarily unavailable. Showing your available historical analytics.';
    }
  } else if (conducted < 5) {
    mlMessage = 'Minimum 5 conducted periods required for live ML predictions. Showing available attendance summary.';
  }

  return sendSuccess(
    res,
    {
      hasData: true,
      insufficientData: conducted < 5,
      aiAvailable,
      message: mlMessage || undefined,
      student: {
        _id: student._id,
        fullName: student.fullName,
        registerNumber: student.registerNumber,
      },
      deterministicSummary: summary,
      lateCount,
      leaveCount,
      risk,
      prediction,
      recommendations: recs,
    },
    'Student AI insights retrieved'
  );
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
  if (req.user?.role !== 'SUPER_ADMIN') {
    filter.institutionId = req.user?.institutionId;
  }
  if (req.user?.role === 'HOD') {
    const faculty = await Faculty.findOne({ userId: req.user.userId }).lean();
    if (faculty) {
      const deptStudentIds = await Student.find({
        institutionId: req.user.institutionId,
        departmentId: faculty.departmentId,
      }).distinct('_id');
      filter.studentId = { $in: deptStudentIds };
    }
  } else if (req.user?.role === 'CLASS_ADVISOR' || req.user?.role === 'FACULTY') {
    const faculty = await Faculty.findOne({ userId: req.user.userId }).lean();
    if (faculty) {
      const [subAssigns, advAssigns] = await Promise.all([
        FacultyAssignment.find({ facultyId: faculty._id, status: 'active' }).distinct('sectionId'),
        ClassAdvisorAssignment.find({ facultyId: faculty._id, status: 'active' }).distinct('sectionId'),
      ]);
      const allowedSections = [...new Set([...subAssigns.map(String), ...advAssigns.map(String)])];
      const classStudentIds = await Student.find({
        institutionId: req.user.institutionId,
        sectionId: { $in: allowedSections },
      }).distinct('_id');
      filter.studentId = { $in: classStudentIds };
    }
  }
  if (req.query.status) filter.status = req.query.status;

  const alerts = await AnomalyAlert.find(filter)
    .populate('studentId', 'fullName registerNumber')
    .sort({ detectedAt: -1 })
    .limit(50)
    .lean();
  return sendSuccess(res, alerts, 'Anomaly alerts retrieved');
});

export const listRecommendations = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw ApiError.unauthorized();
  if (req.user.role === 'SECURITY') {
    throw ApiError.forbidden('Security personnel cannot access student AI recommendations');
  }

  const filter: Record<string, unknown> = { isDismissed: false };

  if (typeof req.query.studentId === 'string' && req.query.studentId) {
    const stu = await Student.findById(req.query.studentId);
    if (!stu) throw ApiError.notFound('Student not found');
    await assertCanAccessStudentAi(req, stu);
    filter.studentId = stu._id;
  } else if (req.user.role === 'STUDENT') {
    const stu = await Student.findOne({ userId: req.user.userId }).lean();
    if (!stu) return sendSuccess(res, [], 'AI recommendations retrieved');
    filter.studentId = stu._id;
  } else if (req.user.role === 'PARENT') {
    const parent = await Parent.findOne({ userId: req.user.userId }).lean();
    if (!parent) return sendSuccess(res, [], 'AI recommendations retrieved');
    const linkedIds = await ParentStudentLink.find({ parentId: parent._id }).distinct('studentId');
    filter.studentId = { $in: linkedIds };
  } else if (req.user.role !== 'SUPER_ADMIN') {
    filter.institutionId = req.user.institutionId;
    if (req.user.role === 'HOD') {
      const faculty = await Faculty.findOne({ userId: req.user.userId }).lean();
      if (faculty) {
        const deptIds = await Student.find({
          institutionId: req.user.institutionId,
          departmentId: faculty.departmentId,
        }).distinct('_id');
        filter.studentId = { $in: deptIds };
      }
    } else if (req.user.role === 'CLASS_ADVISOR' || req.user.role === 'FACULTY') {
      const faculty = await Faculty.findOne({ userId: req.user.userId }).lean();
      if (faculty) {
        const [subAssigns, advAssigns] = await Promise.all([
          FacultyAssignment.find({ facultyId: faculty._id, status: 'active' }).distinct('sectionId'),
          ClassAdvisorAssignment.find({ facultyId: faculty._id, status: 'active' }).distinct('sectionId'),
        ]);
        const allowedSections = [...new Set([...subAssigns.map(String), ...advAssigns.map(String)])];
        const classIds = await Student.find({
          institutionId: req.user.institutionId,
          sectionId: { $in: allowedSections },
        }).distinct('_id');
        filter.studentId = { $in: classIds };
      }
    }
  }

  const recs = await AIRecommendation.find(filter).sort({ generatedAt: -1 }).limit(20).lean();
  return sendSuccess(res, recs, 'AI recommendations retrieved');
});
