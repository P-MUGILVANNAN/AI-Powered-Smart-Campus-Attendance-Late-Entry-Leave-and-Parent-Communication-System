import { Request, Response } from 'express';
import { Model, PopulateOptions } from 'mongoose';
import { asyncHandler } from './asyncHandler';
import { buildPagination, parsePaginationQuery, sendSuccess } from './ApiResponse';
import { ApiError } from './ApiError';
import { resolveInstitutionFilter, resolveWriteInstitutionId } from '../middleware/auth';
import {
  AcademicYear,
  AuditLog,
  Batch,
  Campus,
  Classroom,
  Programme,
  Semester,
} from '../models';

interface CrudOptions {
  resourceName: string;
  searchFields?: string[];
  filterFields?: string[];
  populate?: (string | PopulateOptions)[];
  institutionScoped?: boolean;
}

export function createCrudController<T>(model: Model<T>, options: CrudOptions) {
  const {
    resourceName,
    searchFields = ['name', 'code'],
    filterFields = ['status', 'departmentId', 'semesterId', 'academicYearId', 'programmeId'],
    populate = [],
    institutionScoped = true,
  } = options;

  const list = asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, skip, sortBy, sortOrder } = parsePaginationQuery(req.query);
    const filter: Record<string, unknown> = institutionScoped ? resolveInstitutionFilter(req) : {};

    for (const field of filterFields) {
      if (req.query[field] !== undefined && req.query[field] !== '') {
        filter[field] = req.query[field];
      }
    }

    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    if (search && searchFields.length > 0) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = searchFields.map((f) => ({ [f]: regex }));
    }

    let query = model
      .find(filter)
      .sort({ [sortBy]: sortOrder })
      .skip(skip)
      .limit(limit);

    for (const pop of populate) {
      query = query.populate(pop as PopulateOptions);
    }

    const [items, total] = await Promise.all([query.lean(), model.countDocuments(filter)]);
    return sendSuccess(
      res,
      items,
      `${resourceName} list retrieved`,
      200,
      buildPagination(page, limit, total)
    );
  });

  const getById = asyncHandler(async (req: Request, res: Response) => {
    const filter: Record<string, unknown> = {
      _id: req.params.id,
      ...(institutionScoped ? resolveInstitutionFilter(req) : {}),
    };
    let query = model.findOne(filter);
    for (const pop of populate) {
      query = query.populate(pop as PopulateOptions);
    }
    const item = await query.lean();
    if (!item) {
      throw ApiError.notFound(`${resourceName} not found`);
    }
    return sendSuccess(res, item, `${resourceName} retrieved`);
  });

  const create = asyncHandler(async (req: Request, res: Response) => {
    const body = { ...req.body };
    if (institutionScoped) {
      const resolvedInstitutionId = await resolveWriteInstitutionId(req, {
        departmentId: typeof body.departmentId === 'string' ? body.departmentId : undefined,
      });
      body.institutionId = resolvedInstitutionId;

      // Validate that related academic references belong to the same institution
      const checks: Array<Promise<void>> = [];
      if (body.campusId) {
        checks.push(
          Campus.findById(body.campusId)
            .select('institutionId')
            .lean()
            .then((doc) => {
              if (!doc) throw ApiError.badRequest('Selected campus does not exist');
              if (doc.institutionId.toString() !== resolvedInstitutionId) {
                throw ApiError.forbidden('Selected campus does not belong to your institution');
              }
            })
        );
      }
      if (body.programmeId) {
        checks.push(
          Programme.findById(body.programmeId)
            .select('institutionId')
            .lean()
            .then((doc) => {
              if (!doc) throw ApiError.badRequest('Selected programme does not exist');
              if (doc.institutionId.toString() !== resolvedInstitutionId) {
                throw ApiError.forbidden('Selected programme does not belong to your institution');
              }
            })
        );
      }
      if (body.academicYearId) {
        checks.push(
          AcademicYear.findById(body.academicYearId)
            .select('institutionId')
            .lean()
            .then((doc) => {
              if (!doc) throw ApiError.badRequest('Selected academic year does not exist');
              if (doc.institutionId.toString() !== resolvedInstitutionId) {
                throw ApiError.forbidden('Selected academic year does not belong to your institution');
              }
            })
        );
      }
      if (body.semesterId) {
        checks.push(
          Semester.findById(body.semesterId)
            .select('institutionId')
            .lean()
            .then((doc) => {
              if (!doc) throw ApiError.badRequest('Selected semester does not exist');
              if (doc.institutionId.toString() !== resolvedInstitutionId) {
                throw ApiError.forbidden('Selected semester does not belong to your institution');
              }
            })
        );
      }
      if (body.batchId) {
        checks.push(
          Batch.findById(body.batchId)
            .select('institutionId')
            .lean()
            .then((doc) => {
              if (!doc) throw ApiError.badRequest('Selected batch does not exist');
              if (doc.institutionId.toString() !== resolvedInstitutionId) {
                throw ApiError.forbidden('Selected batch does not belong to your institution');
              }
            })
        );
      }
      if (body.classroomId) {
        checks.push(
          Classroom.findById(body.classroomId)
            .select('institutionId')
            .lean()
            .then((doc) => {
              if (!doc) throw ApiError.badRequest('Selected classroom does not exist');
              if (doc.institutionId.toString() !== resolvedInstitutionId) {
                throw ApiError.forbidden('Selected classroom does not belong to your institution');
              }
            })
        );
      }
      await Promise.all(checks);
    }

    const created = await model.create(body);
    await AuditLog.create({
      institutionId: req.user?.institutionId,
      actorId: req.user?.userId,
      actorRole: req.user?.role,
      action: 'CREATE',
      resourceType: resourceName,
      resourceId: (created as unknown as { _id: { toString(): string } })._id.toString(),
      description: `Created ${resourceName}`,
      ipAddress: req.ip,
    });

    return sendSuccess(res, created, `${resourceName} created successfully`, 201);
  });

  const update = asyncHandler(async (req: Request, res: Response) => {
    const filter: Record<string, unknown> = {
      _id: req.params.id,
      ...(institutionScoped ? resolveInstitutionFilter(req) : {}),
    };
    const updated = await model.findOneAndUpdate(filter, { $set: req.body }, {
      new: true,
      runValidators: true,
    });

    if (!updated) {
      throw ApiError.notFound(`${resourceName} not found`);
    }

    await AuditLog.create({
      institutionId: req.user?.institutionId,
      actorId: req.user?.userId,
      actorRole: req.user?.role,
      action: 'UPDATE',
      resourceType: resourceName,
      resourceId: req.params.id,
      description: `Updated ${resourceName}`,
      ipAddress: req.ip,
    });

    return sendSuccess(res, updated, `${resourceName} updated successfully`);
  });

  const remove = asyncHandler(async (req: Request, res: Response) => {
    const filter: Record<string, unknown> = {
      _id: req.params.id,
      ...(institutionScoped ? resolveInstitutionFilter(req) : {}),
    };
    const deleted = await model.findOneAndDelete(filter);
    if (!deleted) {
      throw ApiError.notFound(`${resourceName} not found`);
    }

    await AuditLog.create({
      institutionId: req.user?.institutionId,
      actorId: req.user?.userId,
      actorRole: req.user?.role,
      action: 'DELETE',
      resourceType: resourceName,
      resourceId: req.params.id,
      description: `Deleted ${resourceName}`,
      ipAddress: req.ip,
    });

    return sendSuccess(res, null, `${resourceName} deleted successfully`);
  });

  return { list, getById, create, update, remove };
}
