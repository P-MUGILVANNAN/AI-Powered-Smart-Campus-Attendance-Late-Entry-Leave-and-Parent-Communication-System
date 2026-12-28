import { Request, Response } from 'express';
import mongoose from 'mongoose';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/ApiResponse';
import { ApiError } from '../utils/ApiError';
import { resolveInstitutionFilter } from '../middleware/auth';
import { getFacultyDepartmentContext, isDepartmentScopedRole } from '../utils/departmentAccess';
import {
  AttendancePrediction,
  AttendanceRecord,
  AttendanceSession,
  AuditLog,
  CounsellingRecord,
  EarlyExit,
  GatePass,
  Institution,
  LateEntry,
  LeaveApplication,
  NotificationDelivery,
  Student,
  StudentRiskAssessment,
} from '../models';

export const REPORT_TYPES = [
  'daily_attendance',
  'weekly_attendance',
  'monthly_attendance',
  'semester_attendance',
  'subject_attendance',
  'student_attendance',
  'department_attendance',
  'section_attendance',
  'attendance_shortage',
  'consecutive_absence',
  'daily_late_entry',
  'monthly_late_entry',
  'repeated_late_arrival',
  'leave_application',
  'approved_leave',
  'rejected_leave',
  'gate_pass',
  'early_exit',
  'faculty_submission',
  'parent_notification',
  'parent_acknowledgement',
  'ai_student_risk',
  'attendance_prediction',
  'counselling_followup',
  'user_activity',
] as const;

type ReportType = (typeof REPORT_TYPES)[number];

async function generateReportRows(
  reportType: ReportType,
  rawFilter: Record<string, unknown>,
  query: Record<string, unknown>
): Promise<{ title: string; columns: string[]; rows: Record<string, unknown>[] }> {
  const filter: Record<string, unknown> = { ...rawFilter };
  const dateFilter: Record<string, unknown> = {};
  if (query.fromDate || query.toDate) {
    dateFilter.date = {};
    if (query.fromDate) (dateFilter.date as Record<string, unknown>).$gte = new Date(String(query.fromDate));
    if (query.toDate) (dateFilter.date as Record<string, unknown>).$lte = new Date(String(query.toDate));
  }
  if (query.departmentId) filter.departmentId = query.departmentId;
  if (query.sectionId) filter.sectionId = query.sectionId;

  const aggFilter: Record<string, unknown> = { ...filter, ...dateFilter };
  for (const key of ['institutionId', 'departmentId', 'sectionId']) {
    if (typeof aggFilter[key] === 'string' && mongoose.isValidObjectId(aggFilter[key])) {
      aggFilter[key] = new mongoose.Types.ObjectId(aggFilter[key] as string);
    }
  }

  switch (reportType) {
    case 'daily_late_entry':
    case 'monthly_late_entry': {
      const items = await LateEntry.find({ ...filter, ...dateFilter })
        .populate('studentId', 'fullName registerNumber')
        .populate('departmentId', 'name code')
        .sort({ date: -1 })
        .lean();
      return {
        title: `Late Entry Report (${reportType.replace(/_/g, ' ').toUpperCase()})`,
        columns: ['Date', 'Register No', 'Student', 'Department', 'Late (Mins)', 'Reason', 'Escalation'],
        rows: items.map((i) => ({
          Date: i.dateString,
          'Register No': i.registerNumber,
          Student: (i.studentId as { fullName?: string })?.fullName || '',
          Department: (i.departmentId as { code?: string })?.code || '',
          'Late (Mins)': i.lateDurationMinutes,
          Reason: i.reason,
          Escalation: i.escalationLevel,
        })),
      };
    }

    case 'repeated_late_arrival': {
      const threshold = 3;
      const agg = await LateEntry.aggregate([
        { $match: aggFilter },
        {
          $group: {
            _id: '$studentId',
            lateCount: { $sum: 1 },
            avgDelay: { $avg: '$lateDurationMinutes' },
            maxDelay: { $max: '$lateDurationMinutes' },
          },
        },
        { $match: { lateCount: { $gte: threshold } } },
        { $lookup: { from: 'students', localField: '_id', foreignField: '_id', as: 'student' } },
        { $unwind: '$student' },
        { $sort: { lateCount: -1 } },
      ]);
      return {
        title: `Repeated Late Arrival Report (>= ${threshold} Late Entries)`,
        columns: ['Register No', 'Student', 'Late Count', 'Avg Delay (Mins)', 'Max Delay (Mins)'],
        rows: agg.map((r) => ({
          'Register No': r.student.registerNumber,
          Student: r.student.fullName,
          'Late Count': r.lateCount,
          'Avg Delay (Mins)': Number(r.avgDelay.toFixed(1)),
          'Max Delay (Mins)': r.maxDelay,
        })),
      };
    }

    case 'leave_application':
    case 'approved_leave':
    case 'rejected_leave': {
      const statusFilter =
        reportType === 'approved_leave'
          ? { status: 'APPROVED' }
          : reportType === 'rejected_leave'
          ? { status: 'REJECTED' }
          : {};
      const items = await LeaveApplication.find({ ...filter, ...statusFilter })
        .populate('studentId', 'fullName registerNumber')
        .populate('departmentId', 'code')
        .sort({ createdAt: -1 })
        .lean();
      return {
        title: `Leave Report (${reportType.replace(/_/g, ' ').toUpperCase()})`,
        columns: ['Register No', 'Student', 'Department', 'Leave Type', 'Days', 'Status'],
        rows: items.map((i) => ({
          'Register No': (i.studentId as { registerNumber?: string })?.registerNumber || '',
          Student: (i.studentId as { fullName?: string })?.fullName || '',
          Department: (i.departmentId as { code?: string })?.code || '',
          'Leave Type': i.leaveTypeName,
          Days: i.totalDays,
          Status: i.status,
        })),
      };
    }

    case 'gate_pass': {
      const items = await GatePass.find(filter)
        .populate('studentId', 'fullName registerNumber')
        .sort({ createdAt: -1 })
        .lean();
      return {
        title: 'Digital Gate Pass Report',
        columns: ['Pass Code', 'Date', 'Register No', 'Student', 'Requested Exit', 'Status'],
        rows: items.map((i) => ({
          'Pass Code': i.passCode,
          Date: i.dateString,
          'Register No': (i.studentId as { registerNumber?: string })?.registerNumber || '',
          Student: (i.studentId as { fullName?: string })?.fullName || '',
          'Requested Exit': i.requestedExitTime,
          Status: i.status,
        })),
      };
    }

    case 'early_exit': {
      const items = await EarlyExit.find(filter)
        .populate('studentId', 'fullName registerNumber')
        .sort({ exitTime: -1 })
        .lean();
      return {
        title: 'Early Exit Report',
        columns: ['Date', 'Register No', 'Student', 'Reason', 'Parent Notified'],
        rows: items.map((i) => ({
          Date: i.dateString,
          'Register No': (i.studentId as { registerNumber?: string })?.registerNumber || '',
          Student: (i.studentId as { fullName?: string })?.fullName || '',
          Reason: i.reason,
          'Parent Notified': i.parentNotified ? 'Yes' : 'No',
        })),
      };
    }

    case 'ai_student_risk': {
      const items = await StudentRiskAssessment.find(filter)
        .populate('studentId', 'fullName registerNumber')
        .populate('departmentId', 'code')
        .sort({ shortageProbability: -1 })
        .lean();
      return {
        title: 'AI Student Attendance Risk Report',
        columns: ['Register No', 'Student', 'Department', 'Attendance %', 'Risk Category', 'Probability'],
        rows: items.map((i) => ({
          'Register No': (i.studentId as { registerNumber?: string })?.registerNumber || '',
          Student: (i.studentId as { fullName?: string })?.fullName || '',
          Department: (i.departmentId as { code?: string })?.code || '',
          'Attendance %': i.currentAttendancePercentage,
          'Risk Category': i.riskCategory,
          Probability: Number((i.shortageProbability * 100).toFixed(1)),
        })),
      };
    }

    case 'attendance_prediction': {
      const items = await AttendancePrediction.find(filter)
        .populate('studentId', 'fullName registerNumber')
        .sort({ predictedEndOfSemester: 1 })
        .lean();
      return {
        title: 'AI Future Attendance Prediction Report',
        columns: ['Register No', 'Student', 'Current %', '7-Day %', '30-Day %', 'End Sem %', 'Trend'],
        rows: items.map((i) => ({
          'Register No': (i.studentId as { registerNumber?: string })?.registerNumber || '',
          Student: (i.studentId as { fullName?: string })?.fullName || '',
          'Current %': i.currentAttendance,
          '7-Day %': i.predicted7Days,
          '30-Day %': i.predicted30Days,
          'End Sem %': i.predictedEndOfSemester,
          Trend: i.trend,
        })),
      };
    }

    case 'counselling_followup': {
      const items = await CounsellingRecord.find(filter)
        .populate('studentId', 'fullName registerNumber')
        .populate('departmentId', 'code')
        .sort({ createdAt: -1 })
        .lean();
      return {
        title: 'Student Counselling & Follow-up Report',
        columns: ['Register No', 'Student', 'Department', 'Concern', 'Status'],
        rows: items.map((i) => ({
          'Register No': (i.studentId as { registerNumber?: string })?.registerNumber || '',
          Student: (i.studentId as { fullName?: string })?.fullName || '',
          Department: (i.departmentId as { code?: string })?.code || '',
          Concern: i.concernCategory,
          Status: i.status,
        })),
      };
    }

    case 'faculty_submission': {
      const items = await AttendanceSession.find(filter)
        .populate('facultyId', 'fullName employeeId')
        .populate('subjectId', 'name code')
        .populate('sectionId', 'name')
        .sort({ date: -1 })
        .lean();
      return {
        title: 'Faculty Attendance Submission Report',
        columns: ['Date', 'Faculty', 'Subject', 'Section', 'Method', 'Status', 'Present', 'Absent'],
        rows: items.map((i) => ({
          Date: i.dateString,
          Faculty: (i.facultyId as { fullName?: string })?.fullName || '',
          Subject: (i.subjectId as { code?: string })?.code || '',
          Section: (i.sectionId as { name?: string })?.name || '',
          Method: i.method,
          Status: i.status,
          Present: i.presentCount,
          Absent: i.absentCount,
        })),
      };
    }

    case 'parent_notification': {
      const items = await NotificationDelivery.find(filter)
        .sort({ createdAt: -1 })
        .lean();
      return {
        title: 'Parent Notification Delivery Report',
        columns: ['Channel', 'Recipient', 'Subject', 'Status', 'Retries'],
        rows: items.map((i) => ({
          Channel: i.channel,
          Recipient: i.recipientAddress,
          Subject: i.subject || '',
          Status: i.status,
          Retries: i.retryCount,
        })),
      };
    }

    case 'user_activity': {
      const items = await AuditLog.find(filter)
        .populate('actorId', 'fullName email role')
        .sort({ createdAt: -1 })
        .lean();
      return {
        title: 'User Activity & Audit Report',
        columns: ['Actor', 'Role', 'Action', 'Resource', 'Description'],
        rows: items.map((i) => ({
          Actor: (i.actorId as { fullName?: string })?.fullName || 'System',
          Role: i.actorRole || '',
          Action: i.action,
          Resource: i.resourceType,
          Description: i.description,
        })),
      };
    }

    case 'daily_attendance':
    case 'weekly_attendance':
    case 'monthly_attendance': {
      const groupByFormat =
        reportType === 'monthly_attendance'
          ? { $substr: ['$dateString', 0, 7] }
          : reportType === 'weekly_attendance'
          ? { $dateToString: { format: '%G-W%V', date: '$date' } }
          : '$dateString';
      const agg = await AttendanceRecord.aggregate([
        { $match: aggFilter },
        {
          $group: {
            _id: groupByFormat,
            totalRecords: { $sum: 1 },
            present: { $sum: { $cond: [{ $eq: ['$status', 'PRESENT'] }, 1, 0] } },
            absent: { $sum: { $cond: [{ $eq: ['$status', 'ABSENT'] }, 1, 0] } },
            late: { $sum: { $cond: [{ $eq: ['$status', 'LATE'] }, 1, 0] } },
          },
        },
        { $sort: { _id: -1 } },
      ]);
      return {
        title: `${reportType.replace(/_/g, ' ').toUpperCase()} Report`,
        columns: ['Period', 'Total Records', 'Present', 'Absent', 'Late', 'Attendance %'],
        rows: agg.map((r) => ({
          Period: r._id,
          'Total Records': r.totalRecords,
          Present: r.present,
          Absent: r.absent,
          Late: r.late,
          'Attendance %':
            r.totalRecords > 0
              ? Number((((r.present + r.late) / r.totalRecords) * 100).toFixed(2))
              : 0,
        })),
      };
    }

    case 'subject_attendance': {
      const agg = await AttendanceRecord.aggregate([
        { $match: aggFilter },
        {
          $group: {
            _id: '$subjectId',
            conducted: { $sum: 1 },
            attended: {
              $sum: {
                $cond: [{ $in: ['$status', ['PRESENT', 'LATE', 'ON_DUTY', 'MEDICAL_LEAVE']] }, 1, 0],
              },
            },
          },
        },
        { $lookup: { from: 'subjects', localField: '_id', foreignField: '_id', as: 'subject' } },
        { $unwind: '$subject' },
        { $sort: { 'subject.code': 1 } },
      ]);
      return {
        title: 'Subject-wise Attendance Report',
        columns: ['Subject Code', 'Subject Name', 'Conducted', 'Attended', 'Percentage %'],
        rows: agg.map((r) => ({
          'Subject Code': r.subject.code,
          'Subject Name': r.subject.name,
          Conducted: r.conducted,
          Attended: r.attended,
          'Percentage %': r.conducted > 0 ? Number(((r.attended / r.conducted) * 100).toFixed(2)) : 0,
        })),
      };
    }

    case 'department_attendance': {
      const agg = await AttendanceRecord.aggregate([
        { $match: aggFilter },
        {
          $group: {
            _id: '$departmentId',
            conducted: { $sum: 1 },
            attended: {
              $sum: {
                $cond: [{ $in: ['$status', ['PRESENT', 'LATE', 'ON_DUTY', 'MEDICAL_LEAVE']] }, 1, 0],
              },
            },
          },
        },
        { $lookup: { from: 'departments', localField: '_id', foreignField: '_id', as: 'dept' } },
        { $unwind: '$dept' },
        { $sort: { 'dept.code': 1 } },
      ]);
      return {
        title: 'Department-wise Attendance Report',
        columns: ['Department Code', 'Department Name', 'Conducted', 'Attended', 'Percentage %'],
        rows: agg.map((r) => ({
          'Department Code': r.dept.code,
          'Department Name': r.dept.name,
          Conducted: r.conducted,
          Attended: r.attended,
          'Percentage %': r.conducted > 0 ? Number(((r.attended / r.conducted) * 100).toFixed(2)) : 0,
        })),
      };
    }

    case 'section_attendance': {
      const agg = await AttendanceRecord.aggregate([
        { $match: aggFilter },
        {
          $group: {
            _id: '$sectionId',
            conducted: { $sum: 1 },
            attended: {
              $sum: {
                $cond: [{ $in: ['$status', ['PRESENT', 'LATE', 'ON_DUTY', 'MEDICAL_LEAVE']] }, 1, 0],
              },
            },
          },
        },
        { $lookup: { from: 'sections', localField: '_id', foreignField: '_id', as: 'sec' } },
        { $unwind: '$sec' },
      ]);
      return {
        title: 'Section-wise Attendance Report',
        columns: ['Section', 'Conducted', 'Attended', 'Percentage %'],
        rows: agg.map((r) => ({
          Section: r.sec.name,
          Conducted: r.conducted,
          Attended: r.attended,
          'Percentage %': r.conducted > 0 ? Number(((r.attended / r.conducted) * 100).toFixed(2)) : 0,
        })),
      };
    }

    case 'consecutive_absence': {
      const agg = await AttendanceRecord.aggregate([
        { $match: { ...aggFilter, status: 'ABSENT' } },
        { $group: { _id: '$studentId', absentCount: { $sum: 1 }, lastAbsent: { $max: '$dateString' } } },
        { $match: { absentCount: { $gte: 3 } } },
        { $lookup: { from: 'students', localField: '_id', foreignField: '_id', as: 'student' } },
        { $unwind: '$student' },
        { $sort: { absentCount: -1 } },
      ]);
      return {
        title: 'Consecutive / High Absence Report (3+ Absences)',
        columns: ['Register No', 'Student Name', 'Total Absences', 'Latest Absence Date'],
        rows: agg.map((r) => ({
          'Register No': r.student.registerNumber,
          'Student Name': r.student.fullName,
          'Total Absences': r.absentCount,
          'Latest Absence Date': r.lastAbsent,
        })),
      };
    }

    case 'parent_acknowledgement': {
      const items = await LateEntry.find({ ...filter, parentAcknowledged: true })
        .populate('studentId', 'fullName registerNumber')
        .sort({ parentAcknowledgedAt: -1 })
        .lean();
      return {
        title: 'Parent Acknowledgement Report',
        columns: ['Date', 'Register No', 'Student', 'Late (Mins)', 'Acknowledged At'],
        rows: items.map((i) => ({
          Date: i.dateString,
          'Register No': i.registerNumber,
          Student: (i.studentId as { fullName?: string })?.fullName || '',
          'Late (Mins)': i.lateDurationMinutes,
          'Acknowledged At': i.parentAcknowledgedAt
            ? new Date(i.parentAcknowledgedAt).toLocaleString()
            : '-',
        })),
      };
    }

    case 'semester_attendance': {
      const agg = await AttendanceRecord.aggregate([
        { $match: aggFilter },
        {
          $group: {
            _id: '$semesterId',
            conducted: { $sum: 1 },
            attended: {
              $sum: {
                $cond: [{ $in: ['$status', ['PRESENT', 'LATE', 'ON_DUTY', 'MEDICAL_LEAVE']] }, 1, 0],
              },
            },
          },
        },
        { $lookup: { from: 'semesters', localField: '_id', foreignField: '_id', as: 'sem' } },
        { $unwind: '$sem' },
        { $sort: { 'sem.number': 1 } },
      ]);
      return {
        title: 'Semester-wise Attendance Report',
        columns: ['Semester', 'Conducted', 'Attended', 'Percentage %'],
        rows: agg.map((r) => ({
          Semester: r.sem.name,
          Conducted: r.conducted,
          Attended: r.attended,
          'Percentage %': r.conducted > 0 ? Number(((r.attended / r.conducted) * 100).toFixed(2)) : 0,
        })),
      };
    }

    case 'attendance_shortage':
    case 'student_attendance':
    default: {
      const agg = await AttendanceRecord.aggregate([
        { $match: aggFilter },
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
        {
          $lookup: {
            from: 'students',
            localField: '_id',
            foreignField: '_id',
            as: 'student',
          },
        },
        { $unwind: '$student' },
        {
          $project: {
            registerNumber: '$student.registerNumber',
            fullName: '$student.fullName',
            conducted: 1,
            attended: 1,
            percentage: {
              $cond: [
                { $gt: ['$conducted', 0] },
                { $round: [{ $multiply: [{ $divide: ['$attended', '$conducted'] }, 100] }, 2] },
                0,
              ],
            },
          },
        },
        ...(reportType === 'attendance_shortage'
          ? [{ $match: { percentage: { $lt: 75 } } }]
          : []),
        { $sort: { percentage: 1 } },
        { $limit: 1000 },
      ]);

      return {
        title:
          reportType === 'attendance_shortage'
            ? 'Attendance Shortage Report (< 75%)'
            : `Attendance Report (${reportType.replace(/_/g, ' ').toUpperCase()})`,
        columns: ['Register No', 'Student Name', 'Conducted', 'Attended', 'Percentage %'],
        rows: agg.map((r) => ({
          'Register No': r.registerNumber,
          'Student Name': r.fullName,
          Conducted: r.conducted,
          Attended: r.attended,
          'Percentage %': r.percentage,
        })),
      };
    }
  }
}

export const getReportData = asyncHandler(async (req: Request, res: Response) => {
  const reportType = req.params.type as ReportType;
  if (!REPORT_TYPES.includes(reportType)) {
    throw ApiError.badRequest(`Unsupported report type: ${reportType}`);
  }

  const filter = resolveInstitutionFilter(req);
  const effectiveQuery: Record<string, unknown> = { ...req.query };
  if (isDepartmentScopedRole(req.user?.role)) {
    const { departmentId, allowedSectionIds } = await getFacultyDepartmentContext(req);
    filter.departmentId = departmentId;
    effectiveQuery.departmentId = departmentId.toString();
    if (req.user?.role === 'CLASS_ADVISOR' || req.user?.role === 'FACULTY') {
      if (effectiveQuery.sectionId && !allowedSectionIds.includes(String(effectiveQuery.sectionId))) {
        throw ApiError.forbidden('You are not assigned to this section');
      }
      if (!effectiveQuery.sectionId) {
        filter.sectionId = { $in: allowedSectionIds };
      }
    }
  }
  const data = await generateReportRows(reportType, filter, effectiveQuery);
  return sendSuccess(res, data, 'Report generated');
});

export const exportReport = asyncHandler(async (req: Request, res: Response) => {
  const reportType = req.params.type as ReportType;
  const format = String(req.query.format || 'csv').toLowerCase();
  if (!REPORT_TYPES.includes(reportType)) {
    throw ApiError.badRequest(`Unsupported report type: ${reportType}`);
  }

  const filter = resolveInstitutionFilter(req);
  const effectiveQuery: Record<string, unknown> = { ...req.query };
  if (isDepartmentScopedRole(req.user?.role)) {
    const { departmentId, allowedSectionIds } = await getFacultyDepartmentContext(req);
    filter.departmentId = departmentId;
    effectiveQuery.departmentId = departmentId.toString();
    if (req.user?.role === 'CLASS_ADVISOR' || req.user?.role === 'FACULTY') {
      if (effectiveQuery.sectionId && !allowedSectionIds.includes(String(effectiveQuery.sectionId))) {
        throw ApiError.forbidden('You are not assigned to this section');
      }
      if (!effectiveQuery.sectionId) {
        filter.sectionId = { $in: allowedSectionIds };
      }
    }
  }
  const { title, columns, rows } = await generateReportRows(reportType, filter, effectiveQuery);

  if (format === 'excel' || format === 'xlsx') {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Report');
    sheet.columns = columns.map((col) => ({ header: col, key: col, width: 22 }));
    rows.forEach((row) => sheet.addRow(row));

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${reportType}.xlsx"`);
    await workbook.xlsx.write(res);
    return res.end();
  }

  if (format === 'pdf') {
    const institution = req.user?.institutionId
      ? await Institution.findById(req.user.institutionId).lean()
      : null;
    const instName = institution?.name || 'CampusSync AI Institution';

    const doc = new PDFDocument({ margin: 40, size: 'A4', bufferPages: true });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${reportType}.pdf"`);
    doc.pipe(res);

    doc.fontSize(16).fillColor('#0F172A').text(instName, { align: 'center' });
    doc.fontSize(12).fillColor('#2563EB').text(title, { align: 'center' });
    doc
      .fontSize(9)
      .fillColor('#64748B')
      .text(`Generated on: ${new Date().toLocaleString()} | Total Records: ${rows.length}`, {
        align: 'center',
      });
    doc.moveDown(1.5);

    doc.fontSize(9).fillColor('#0F172A').text(columns.join('  |  '), { underline: true });
    doc.moveDown(0.5);

    for (const row of rows) {
      const line = columns.map((c) => String(row[c] ?? '')).join('  |  ');
      doc.fontSize(8).fillColor('#334155').text(line);
      doc.moveDown(0.25);
    }

    doc.moveDown(2);
    doc.fontSize(9).fillColor('#0F172A').text('Authorized Signature: ______________________', {
      align: 'right',
    });

    const pages = doc.bufferedPageRange();
    for (let i = 0; i < pages.count; i++) {
      doc.switchToPage(i);
      doc
        .fontSize(8)
        .fillColor('#64748B')
        .text(`Page ${i + 1} of ${pages.count}`, 40, doc.page.height - 30, { align: 'center' });
    }

    doc.end();
    return;
  }

  // Default CSV
  const escapeCsv = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const csvLines = [
    columns.map(escapeCsv).join(','),
    ...rows.map((r) => columns.map((c) => escapeCsv(r[c])).join(',')),
  ];
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="${reportType}.csv"`);
  return res.send(csvLines.join('\n'));
});
