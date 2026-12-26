import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import { createCrudController } from '../utils/crudFactory';
import {
  AcademicYear,
  Batch,
  Campus,
  Classroom,
  Department,
  Holiday,
  Institution,
  Period,
  Programme,
  Section,
  Semester,
  Subject,
} from '../models';

function buildCrudRouter<T>(
  controller: ReturnType<typeof createCrudController<T>>,
  writeRoles: ('SUPER_ADMIN' | 'COLLEGE_ADMIN' | 'HOD')[] = ['SUPER_ADMIN', 'COLLEGE_ADMIN']
) {
  const r = Router();
  r.use(authenticate);
  r.get('/', controller.list);
  r.get('/:id', controller.getById);
  r.post('/', authorize(...writeRoles), controller.create);
  r.put('/:id', authorize(...writeRoles), controller.update);
  r.delete('/:id', authorize(...writeRoles), controller.remove);
  return r;
}

export const institutionRouter = buildCrudRouter(
  createCrudController(Institution, {
    resourceName: 'Institution',
    searchFields: ['name', 'code', 'city'],
    institutionScoped: false,
  }),
  ['SUPER_ADMIN']
);

export const campusRouter = buildCrudRouter(
  createCrudController(Campus, {
    resourceName: 'Campus',
    searchFields: ['name', 'code', 'city'],
    populate: [{ path: 'institutionId', select: 'name code' }],
  })
);

export const departmentRouter = buildCrudRouter(
  createCrudController(Department, {
    resourceName: 'Department',
    searchFields: ['name', 'code'],
    populate: [
      { path: 'institutionId', select: 'name code' },
      { path: 'campusId', select: 'name code' },
      { path: 'hodUserId', select: 'fullName email' },
    ],
  })
);

export const programmeRouter = buildCrudRouter(
  createCrudController(Programme, {
    resourceName: 'Programme',
    searchFields: ['name', 'code'],
    populate: [
      { path: 'institutionId', select: 'name code' },
      { path: 'departmentId', select: 'name code' },
    ],
  })
);

export const academicYearRouter = buildCrudRouter(
  createCrudController(AcademicYear, {
    resourceName: 'AcademicYear',
    searchFields: ['name'],
    populate: [{ path: 'institutionId', select: 'name code' }],
  })
);

export const batchRouter = buildCrudRouter(
  createCrudController(Batch, {
    resourceName: 'Batch',
    searchFields: ['name'],
    populate: [
      { path: 'institutionId', select: 'name code' },
      { path: 'programmeId', select: 'name code departmentId' },
    ],
  })
);

export const semesterRouter = buildCrudRouter(
  createCrudController(Semester, {
    resourceName: 'Semester',
    searchFields: ['name'],
    populate: [
      { path: 'institutionId', select: 'name code' },
      { path: 'academicYearId', select: 'name' },
    ],
  })
);

export const sectionRouter = buildCrudRouter(
  createCrudController(Section, {
    resourceName: 'Section',
    searchFields: ['name'],
    populate: [
      { path: 'institutionId', select: 'name code' },
      { path: 'departmentId', select: 'name code' },
      { path: 'programmeId', select: 'name code' },
      { path: 'batchId', select: 'name' },
      { path: 'semesterId', select: 'name number' },
      { path: 'classroomId', select: 'name code' },
    ],
  })
);

export const subjectRouter = buildCrudRouter(
  createCrudController(Subject, {
    resourceName: 'Subject',
    searchFields: ['name', 'code'],
    filterFields: ['status', 'departmentId', 'programmeId', 'semesterNumber', 'subjectType'],
    populate: [
      { path: 'departmentId', select: 'name code' },
      { path: 'programmeId', select: 'name code' },
    ],
  })
);

export const classroomRouter = buildCrudRouter(
  createCrudController(Classroom, {
    resourceName: 'Classroom',
    searchFields: ['name', 'code', 'building'],
    filterFields: ['status', 'roomType', 'campusId'],
    populate: [
      { path: 'institutionId', select: 'name code' },
      { path: 'campusId', select: 'name code' },
    ],
  })
);

export const periodRouter = buildCrudRouter(
  createCrudController(Period, {
    resourceName: 'Period',
    searchFields: ['name'],
  })
);

export const holidayRouter = buildCrudRouter(
  createCrudController(Holiday, {
    resourceName: 'Holiday',
    searchFields: ['name', 'description'],
    filterFields: ['holidayType', 'affectsAttendance'],
  })
);
