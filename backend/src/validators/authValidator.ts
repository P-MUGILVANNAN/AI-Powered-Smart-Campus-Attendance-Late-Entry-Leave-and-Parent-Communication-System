import { z } from 'zod';

export const loginSchema = z.object({
  emailOrId: z.string().min(3, 'Email or institutional ID is required').trim(),
  password: z.string().min(1, 'Password is required'),
});

export const PUBLIC_REGISTRATION_ROLES = [
  'STUDENT',
  'PARENT',
  'FACULTY',
  'CLASS_ADVISOR',
  'HOD',
  'SECURITY',
] as const;

export const registerSchema = z
  .object({
    fullName: z.string().min(2, 'Full name must be at least 2 characters').max(100).trim(),
    email: z.string().email('Valid email address is required').trim().toLowerCase(),
    phone: z
      .string()
      .trim()
      .regex(/^[+\d\s()-]{7,20}$/, 'Valid phone number is required'),
    role: z.enum(PUBLIC_REGISTRATION_ROLES, {
      errorMap: () => ({ message: 'Selected role is not permitted for self-registration' }),
    }),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
      .regex(/[0-9]/, 'Password must contain at least one number'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required').optional(),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email('Valid email is required').trim().toLowerCase(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10, 'Valid reset token is required'),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
});
