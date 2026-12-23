import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/ApiResponse';
import { ApiError } from '../utils/ApiError';
import { resolveInstitutionFilter } from '../middleware/auth';
import { Faculty, Period, Student, Timetable, TimetableException } from '../models';

export const getTimetable = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> = {
    ...resolveInstitutionFilter(req),
    status: 'active',
  };

  if (req.query.sectionId) filter.sectionId = req.query.sectionId;
  if (req.query.departmentId) filter.departmentId = req.query.departmentId;
  if (req.query.facultyId) filter.facultyId = req.query.facultyId;
  if (req.query.semesterId) filter.semesterId = req.query.semesterId;
  if (req.query.dayOfWeek) filter.dayOfWeek = req.query.dayOfWeek;

  if (req.user?.role === 'STUDENT') {
    const stu = await Student.findOne({ userId: req.user.userId });
    if (stu) {
      filter.sectionId = stu.sectionId;
      filter.semesterId = stu.semesterId;
    }
  } else if (req.user?.role === 'FACULTY' && !req.query.sectionId && !req.query.facultyId) {
    const fac = await Faculty.findOne({ userId: req.user.userId });
    if (fac) filter.facultyId = fac._id;
  }

  const entries = await Timetable.find(filter)
    .populate('subjectId', 'name code subjectType')
    .populate('facultyId', 'fullName employeeId')
    .populate('sectionId', 'name')
    .populate('classroomId', 'name code building')
    .populate('departmentId', 'name code')
    .sort({ dayOfWeek: 1, periodNumber: 1 })
    .lean();

  return sendSuccess(res, entries, 'Timetable retrieved');
});

export const createTimetableEntry = asyncHandler(async (req: Request, res: Response) => {
  const institutionId = req.user?.institutionId || req.body.institutionId;
  const {
    departmentId,
    academicYearId,
    semesterId,
    sectionId,
    dayOfWeek,
    periodId,
    subjectId,
    facultyId,
    classroomId,
  } = req.body;

  const period = await Period.findById(periodId);
  if (!period) throw ApiError.notFound('Period configuration not found');

  // Check section duplicate
  const sectionConflict = await Timetable.findOne({
    institutionId,
    semesterId,
    sectionId,
    dayOfWeek,
    periodNumber: period.periodNumber,
    status: 'active',
  });
  if (sectionConflict) {
    throw ApiError.conflict(
      `Section already has a class scheduled on ${dayOfWeek} period ${period.periodNumber}`
    );
  }

  // Check faculty conflict
  const facultyConflict = await Timetable.findOne({
    institutionId,
    semesterId,
    facultyId,
    dayOfWeek,
    periodNumber: period.periodNumber,
    status: 'active',
  });
  if (facultyConflict) {
    throw ApiError.conflict(
      `Faculty is already assigned to another class on ${dayOfWeek} period ${period.periodNumber}`
    );
  }

  // Check classroom conflict
  if (classroomId) {
    const roomConflict = await Timetable.findOne({
      institutionId,
      semesterId,
      classroomId,
      dayOfWeek,
      periodNumber: period.periodNumber,
      status: 'active',
    });
    if (roomConflict) {
      throw ApiError.conflict(
        `Classroom is already occupied on ${dayOfWeek} period ${period.periodNumber}`
      );
    }
  }

  const entry = await Timetable.create({
    institutionId,
    departmentId,
    academicYearId,
    semesterId,
    sectionId,
    dayOfWeek,
    periodId,
    periodNumber: period.periodNumber,
    startTime: period.startTime,
    endTime: period.endTime,
    subjectId,
    facultyId,
    classroomId,
  });

  return sendSuccess(res, entry, 'Timetable entry created', 201);
});

export const deleteTimetableEntry = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> = {
    _id: req.params.id,
    ...resolveInstitutionFilter(req),
  };
  const deleted = await Timetable.findOneAndDelete(filter);
  if (!deleted) throw ApiError.notFound('Timetable entry not found');
  return sendSuccess(res, null, 'Timetable entry deleted');
});

export const createTimetableException = asyncHandler(async (req: Request, res: Response) => {
  const institutionId = req.user?.institutionId || req.body.institutionId;
  const exception = await TimetableException.create({
    ...req.body,
    institutionId,
    createdBy: req.user?.userId,
  });
  return sendSuccess(res, exception, 'Timetable exception recorded', 201);
});
