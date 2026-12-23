import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { RoleName, User } from '../models';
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
    throw ApiError.forbidden('No institution assigned to user');
  }
  return { institutionId: req.user.institutionId };
}
