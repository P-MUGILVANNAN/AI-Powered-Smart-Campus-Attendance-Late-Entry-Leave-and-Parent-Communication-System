import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { Department, Institution, RoleName, Student, User } from '../models';
import { ApiError } from '../utils/ApiError';

export interface AuthPayload {
  userId: string;
  role: RoleName;
  additionalRoles: RoleName[];
  institutionId?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: {
        userId: string;
        email: string;
        fullName: string;
        role: RoleName;
        additionalRoles: RoleName[];
        institutionId?: string;
        permissions: string[];
      };
    }
  }
}

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    const token =
      authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

    if (!token) {
      throw ApiError.unauthorized('Authentication token is required');
    }

    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as AuthPayload;
    const user = await User.findById(decoded.userId).lean();

    if (!user) {
      throw ApiError.unauthorized('User account no longer exists');
    }

    if (user.status === 'inactive') {
      throw ApiError.forbidden('Account is deactivated. Contact administrator.');
    }

    if (user.status === 'locked' && user.lockedUntil && user.lockedUntil > new Date()) {
      throw ApiError.forbidden('Account is temporarily locked due to failed login attempts.');
    }

    req.user = {
      userId: user._id.toString(),
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      additionalRoles: user.additionalRoles || [],
      institutionId: user.institutionId ? user.institutionId.toString() : undefined,
      permissions: user.permissions || [],
    };

    next();
  } catch (err) {
    if (err instanceof ApiError) {
      next(err);
      return;
    }
    next(ApiError.unauthorized('Invalid or expired access token'));
  }
}

export function authorize(...allowedRoles: RoleName[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(ApiError.unauthorized('Authentication required'));
      return;
    }

    const userRoles = new Set<RoleName>([req.user.role, ...(req.user.additionalRoles || [])]);
    const hasRole = allowedRoles.some((r) => userRoles.has(r));

    if (!hasRole) {
      next(
        ApiError.forbidden(
          `Access denied. Required role: ${allowedRoles.join(' or ')}`
        )
      );
      return;
    }

    next();
  };
}

export function resolveInstitutionFilter(req: Request): Record<string, unknown> {
  if (!req.user) return {};
  if (req.user.role === 'SUPER_ADMIN') {
    const queryInst = req.query.institutionId as string | undefined;
    return queryInst ? { institutionId: queryInst } : {};
  }
  if (!req.user.institutionId) {
    throw ApiError.forbidden('No institution is assigned to your account. Please contact an administrator.');
  }
  return { institutionId: req.user.institutionId };
}

/**
 * Resolves the authoritative institutionId for write operations.
 * - Non-SUPER_ADMIN users are strictly scoped to their own assigned institutionId.
 * - SUPER_ADMIN can supply req.body.institutionId, or have it inferred from a selected departmentId/studentId.
 * - Validates that any provided departmentId belongs to the resolved institutionId.
 */
export async function resolveWriteInstitutionId(
  req: Request,
  options?: { departmentId?: string; studentId?: string }
): Promise<string> {
  if (!req.user) {
    throw ApiError.unauthorized('Authentication required');
  }

  let institutionId: string | undefined;

  if (req.user.role === 'SUPER_ADMIN') {
    institutionId =
      (typeof req.body?.institutionId === 'string' && req.body.institutionId.trim()) ||
      req.user.institutionId;

    if (!institutionId && options?.departmentId) {
      const dept = await Department.findById(options.departmentId).select('institutionId').lean();
      if (!dept) {
        throw ApiError.badRequest('Selected department does not exist');
      }
      institutionId = dept.institutionId.toString();
    }

    if (!institutionId && options?.studentId) {
      const stu = await Student.findById(options.studentId).select('institutionId').lean();
      if (!stu) {
        throw ApiError.badRequest('Selected student does not exist');
      }
      institutionId = stu.institutionId.toString();
    }

    if (!institutionId) {
      const defaultInst = await Institution.findOne({ status: 'active' }).select('_id').lean();
      if (defaultInst) {
        institutionId = defaultInst._id.toString();
      }
    }

    if (!institutionId) {
      throw ApiError.badRequest('Institution is required. Please select an institution or department.');
    }
  } else {
    if (!req.user.institutionId) {
      throw ApiError.forbidden(
        'No institution is assigned to your account. Please contact a Super Admin to assign an institution.'
      );
    }
    institutionId = req.user.institutionId;
  }

  if (options?.departmentId) {
    const dept = await Department.findById(options.departmentId).select('institutionId').lean();
    if (!dept) {
      throw ApiError.badRequest('Selected department does not exist');
    }
    if (dept.institutionId.toString() !== institutionId.toString()) {
      throw ApiError.forbidden('Selected department does not belong to your institution');
    }
  }

  return institutionId;
}
