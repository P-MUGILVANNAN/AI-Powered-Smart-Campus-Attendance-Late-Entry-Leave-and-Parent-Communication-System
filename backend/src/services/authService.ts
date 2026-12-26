import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import {
  AuditLog,
  Institution,
  IUser,
  LoginHistory,
  RefreshSession,
  Role,
  User,
} from '../models';
import { ApiError } from '../utils/ApiError';

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function generateAccessToken(user: IUser): string {
  return jwt.sign(
    {
      userId: user._id.toString(),
      role: user.role,
      additionalRoles: user.additionalRoles || [],
      institutionId: user.institutionId ? user.institutionId.toString() : undefined,
    },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.ACCESS_TOKEN_EXPIRY as jwt.SignOptions['expiresIn'] }
  );
}

function generateRefreshToken(user: IUser): string {
  return jwt.sign(
    {
      userId: user._id.toString(),
      tokenId: crypto.randomBytes(16).toString('hex'),
    },
    env.JWT_REFRESH_SECRET,
    { expiresIn: env.REFRESH_TOKEN_EXPIRY as jwt.SignOptions['expiresIn'] }
  );
}

const RESTRICTED_PUBLIC_ROLES = new Set(['SUPER_ADMIN', 'COLLEGE_ADMIN']);

export async function registerUser(params: {
  fullName: string;
  email: string;
  phone: string;
  role: 'STUDENT' | 'PARENT' | 'FACULTY' | 'CLASS_ADVISOR' | 'HOD' | 'SECURITY';
  password: string;
}) {
  const { fullName, email, phone, role, password } = params;
  const normalizedEmail = email.trim().toLowerCase();

  if (RESTRICTED_PUBLIC_ROLES.has(role)) {
    throw ApiError.forbidden('Administrative accounts cannot be created via public registration');
  }

  const existing = await User.findOne({ email: normalizedEmail }).lean();
  if (existing) {
    throw ApiError.conflict('An account with this email address already exists');
  }

  const defaultInstitution = await Institution.findOne().select('_id').lean();
  const passwordHash = await bcrypt.hash(password, 10);

  const user = await User.create({
    institutionId: defaultInstitution?._id,
    fullName: fullName.trim(),
    email: normalizedEmail,
    phone: phone.trim(),
    role,
    passwordHash,
    status: 'active',
    mustChangePassword: false,
  });

  await AuditLog.create({
    institutionId: user.institutionId,
    actorId: user._id,
    actorRole: user.role,
    action: 'USER_REGISTERED',
    resourceType: 'User',
    resourceId: user._id.toString(),
    description: `Self-registered user (${user.role})`,
  });

  return {
    id: user._id.toString(),
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
  };
}

export async function loginUser(params: {
  emailOrId: string;
  password: string;
  ipAddress?: string;
  userAgent?: string;
}) {
  const { emailOrId, password, ipAddress, userAgent } = params;
  const normalized = emailOrId.trim();

  const user = await User.findOne({
    $or: [
      { email: normalized.toLowerCase() },
      { institutionalId: normalized },
      { institutionalId: normalized.toUpperCase() },
    ],
  }).select('+passwordHash');

  if (!user) {
    await LoginHistory.create({
      emailOrId: normalized,
      status: 'failed',
      failureReason: 'User not found',
      ipAddress,
      userAgent,
    });
    throw ApiError.unauthorized('Invalid email/ID or password');
  }

  if (user.status === 'inactive') {
    await LoginHistory.create({
      userId: user._id,
      institutionId: user.institutionId,
      emailOrId: normalized,
      status: 'failed',
      failureReason: 'Account deactivated',
      ipAddress,
      userAgent,
    });
    throw ApiError.forbidden('Your account has been deactivated');
  }

  if (user.status === 'locked' && user.lockedUntil && user.lockedUntil > new Date()) {
    await LoginHistory.create({
      userId: user._id,
      institutionId: user.institutionId,
      emailOrId: normalized,
      status: 'locked',
      failureReason: 'Account temporarily locked',
      ipAddress,
      userAgent,
    });
    throw ApiError.forbidden(
      `Account is locked due to too many failed attempts. Try again after ${user.lockedUntil.toISOString()}`
    );
  }

  const isValid = await user.comparePassword(password);
  if (!isValid) {
    user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
    if (user.failedLoginAttempts >= env.MAX_FAILED_LOGINS) {
      user.status = 'locked';
      user.lockedUntil = new Date(Date.now() + env.LOCKOUT_MINUTES * 60 * 1000);
    }
    await user.save();

    await LoginHistory.create({
      userId: user._id,
      institutionId: user.institutionId,
      emailOrId: normalized,
      status: user.status === 'locked' ? 'locked' : 'failed',
      failureReason: 'Invalid password',
      ipAddress,
      userAgent,
    });
    throw ApiError.unauthorized('Invalid email/ID or password');
  }

  // Successful login
  user.failedLoginAttempts = 0;
  user.lockedUntil = undefined;
  if (user.status === 'locked') {
    user.status = 'active';
  }
  user.lastLoginAt = new Date();
  await user.save();

  const roleDoc = await Role.findOne({ name: user.role }).lean();
  const effectivePermissions = Array.from(
    new Set([...(roleDoc?.permissions || []), ...(user.permissions || [])])
  );

  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);

  await RefreshSession.create({
    userId: user._id,
    tokenHash: hashToken(refreshToken),
    userAgent,
    ipAddress,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });

  await LoginHistory.create({
    userId: user._id,
    institutionId: user.institutionId,
    emailOrId: normalized,
    status: 'success',
    ipAddress,
    userAgent,
  });

  return {
    accessToken,
    refreshToken,
    user: {
      id: user._id.toString(),
      email: user.email,
      institutionalId: user.institutionalId,
      fullName: user.fullName,
      role: user.role,
      additionalRoles: user.additionalRoles || [],
      institutionId: user.institutionId ? user.institutionId.toString() : undefined,
      mustChangePassword: user.mustChangePassword,
      avatarUrl: user.avatarUrl,
      permissions: effectivePermissions,
    },
  };
}

export async function rotateRefreshToken(params: {
  refreshToken: string;
  ipAddress?: string;
  userAgent?: string;
}) {
  const { refreshToken, ipAddress, userAgent } = params;
  let decoded: { userId: string };

  try {
    decoded = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as { userId: string };
  } catch {
    throw ApiError.unauthorized('Invalid or expired refresh token');
  }

  const tokenHash = hashToken(refreshToken);
  const existingSession = await RefreshSession.findOne({ tokenHash });

  if (!existingSession || existingSession.revokedAt || existingSession.expiresAt < new Date()) {
    // Possible token reuse: revoke all sessions for safety if token was already rotated
    if (existingSession?.revokedAt) {
      await RefreshSession.updateMany(
        { userId: existingSession.userId, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
    }
    throw ApiError.unauthorized('Refresh session is no longer valid');
  }

  const user = await User.findById(decoded.userId);
  if (!user || user.status !== 'active') {
    throw ApiError.unauthorized('User account is not active');
  }

  const newAccessToken = generateAccessToken(user);
  const newRefreshToken = generateRefreshToken(user);
  const newHash = hashToken(newRefreshToken);

  existingSession.revokedAt = new Date();
  existingSession.replacedByTokenHash = newHash;
  await existingSession.save();

  await RefreshSession.create({
    userId: user._id,
    tokenHash: newHash,
    userAgent,
    ipAddress,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });

  return {
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
  };
}

export async function logoutSession(refreshToken?: string): Promise<void> {
  if (!refreshToken) return;
  const tokenHash = hashToken(refreshToken);
  await RefreshSession.findOneAndUpdate(
    { tokenHash, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}

export async function logoutAllSessions(userId: string): Promise<void> {
  await RefreshSession.updateMany(
    { userId, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}

export async function requestPasswordReset(email: string): Promise<{ resetToken?: string }> {
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) {
    // Do not reveal whether email exists
    return {};
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  user.passwordResetToken = hashToken(rawToken);
  user.passwordResetExpires = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes
  await user.save();

  return {
    resetToken: env.NODE_ENV === 'development' ? rawToken : undefined,
  };
}

export async function resetPasswordWithToken(token: string, newPassword: string): Promise<void> {
  const hashed = hashToken(token);
  const user = await User.findOne({
    passwordResetToken: hashed,
    passwordResetExpires: { $gt: new Date() },
  }).select('+passwordResetToken +passwordResetExpires +passwordHash');

  if (!user) {
    throw ApiError.badRequest('Invalid or expired password reset token');
  }

  user.passwordHash = await bcrypt.hash(newPassword, 10);
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  user.mustChangePassword = false;
  user.failedLoginAttempts = 0;
  user.lockedUntil = undefined;
  if (user.status === 'locked') user.status = 'active';
  await user.save();

  await logoutAllSessions(user._id.toString());

  await AuditLog.create({
    institutionId: user.institutionId,
    actorId: user._id,
    actorRole: user.role,
    action: 'PASSWORD_RESET',
    resourceType: 'User',
    resourceId: user._id.toString(),
    description: 'User reset password via reset token',
  });
}

export async function changeUserPassword(
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) {
    throw ApiError.notFound('User not found');
  }

  const matches = await user.comparePassword(currentPassword);
  if (!matches) {
    throw ApiError.badRequest('Current password is incorrect');
  }

  user.passwordHash = await bcrypt.hash(newPassword, 10);
  user.mustChangePassword = false;
  await user.save();

  await AuditLog.create({
    institutionId: user.institutionId,
    actorId: user._id,
    actorRole: user.role,
    action: 'PASSWORD_CHANGED',
    resourceType: 'User',
    resourceId: user._id.toString(),
    description: 'User changed password',
  });
}
