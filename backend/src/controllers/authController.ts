import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/ApiResponse';
import { ApiError } from '../utils/ApiError';
import * as authService from '../services/authService';
import { LoginHistory, User, Student, Faculty, Parent, ParentStudentLink, Security } from '../models';
import { env } from '../config/env';

const REFRESH_COOKIE_NAME = 'campussync_refresh';

function setRefreshCookie(res: Response, token: string): void {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: env.NODE_ENV === 'production' ? 'strict' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/api/v1/auth',
  });
}

export const register = asyncHandler(async (_req: Request, _res: Response) => {
  throw ApiError.forbidden(
    'Public registration is disabled. User accounts are created by the campus administrator.'
  );
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const { emailOrId, password } = req.body;
  const result = await authService.loginUser({
    emailOrId,
    password,
    ipAddress: req.ip,
    userAgent: req.get('user-agent'),
  });

  setRefreshCookie(res, result.refreshToken);

  return sendSuccess(res, {
    accessToken: result.accessToken,
    refreshToken: result.refreshToken,
    user: result.user,
  }, 'Login successful');
});

export const refresh = asyncHandler(async (req: Request, res: Response) => {
  const token = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;
  if (!token) {
    throw ApiError.unauthorized('Refresh token is required');
  }

  const tokens = await authService.rotateRefreshToken({
    refreshToken: token,
    ipAddress: req.ip,
    userAgent: req.get('user-agent'),
  });

  setRefreshCookie(res, tokens.refreshToken);

  return sendSuccess(res, tokens, 'Token refreshed successfully');
});

export const logout = asyncHandler(async (req: Request, res: Response) => {
  const token = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;
  await authService.logoutSession(token);
  res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/v1/auth' });
  return sendSuccess(res, null, 'Logged out successfully');
});

export const logoutAll = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw ApiError.unauthorized();
  await authService.logoutAllSessions(req.user.userId);
  res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/v1/auth' });
  return sendSuccess(res, null, 'Logged out from all devices');
});

export const me = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw ApiError.unauthorized();
  const user = await User.findById(req.user.userId).populate('institutionId', 'name code logoUrl timezone').lean();
  if (!user) throw ApiError.notFound('User not found');

  let profile: unknown = null;
  if (user.role === 'STUDENT') {
    profile = await Student.findOne({ userId: user._id })
      .populate('departmentId', 'name code')
      .populate('sectionId', 'name')
      .populate('semesterId', 'name number')
      .lean();
  } else if (['FACULTY', 'CLASS_ADVISOR', 'HOD'].includes(user.role)) {
    profile = await Faculty.findOne({ userId: user._id })
      .populate('departmentId', 'name code')
      .lean();
  } else if (user.role === 'PARENT') {
    const parent = await Parent.findOne({ userId: user._id }).lean();
    if (parent) {
      const links = await ParentStudentLink.find({ parentId: parent._id })
        .populate('studentId', 'fullName registerNumber departmentId sectionId semesterId')
        .lean();
      profile = { ...parent, linkedStudents: links.map((l) => l.studentId).filter(Boolean) };
    }
  } else if (user.role === 'SECURITY') {
    profile = await Security.findOne({ userId: user._id }).lean();
  }

  return sendSuccess(res, { user, profile }, 'Profile retrieved');
});

export const forgotPassword = asyncHandler(async (req: Request, res: Response) => {
  const { email } = req.body;
  const result = await authService.requestPasswordReset(email);
  return sendSuccess(
    res,
    result,
    'If an account with that email exists, a password reset link has been generated.'
  );
});

export const resetPassword = asyncHandler(async (req: Request, res: Response) => {
  const { token, newPassword } = req.body;
  await authService.resetPasswordWithToken(token, newPassword);
  return sendSuccess(res, null, 'Password has been reset successfully');
});

export const changePassword = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw ApiError.unauthorized();
  const { currentPassword, newPassword } = req.body;
  await authService.changeUserPassword(req.user.userId, currentPassword, newPassword);
  return sendSuccess(res, null, 'Password changed successfully');
});

export const getLoginHistory = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw ApiError.unauthorized();
  const history = await LoginHistory.find({ userId: req.user.userId })
    .sort({ createdAt: -1 })
    .limit(20)
    .lean();
  return sendSuccess(res, history, 'Login history retrieved');
});
