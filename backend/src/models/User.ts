import mongoose, { Document, Schema, Types } from 'mongoose';
import bcrypt from 'bcryptjs';
import { RoleName } from './Role';

export interface IUser extends Document {
  institutionId?: Types.ObjectId;
  campusId?: Types.ObjectId;
  email: string;
  institutionalId?: string;
  passwordHash: string;
  fullName: string;
  phone?: string;
  avatarUrl?: string;
  role: RoleName;
  additionalRoles: RoleName[];
  permissions: string[];
  status: 'active' | 'inactive' | 'locked';
  mustChangePassword: boolean;
  failedLoginAttempts: number;
  lockedUntil?: Date;
  lastLoginAt?: Date;
  passwordResetToken?: string;
  passwordResetExpires?: Date;
  otpCode?: string;
  otpExpires?: Date;
  comparePassword(candidatePassword: string): Promise<boolean>;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', index: true },
    campusId: { type: Schema.Types.ObjectId, ref: 'Campus', index: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    institutionalId: { type: String, trim: true, sparse: true, index: true },
    passwordHash: { type: String, required: true, select: false },
    fullName: { type: String, required: true, trim: true },
    phone: { type: String, trim: true },
    avatarUrl: { type: String },
    role: {
      type: String,
      required: true,
      enum: [
        'SUPER_ADMIN',
        'COLLEGE_ADMIN',
        'HOD',
        'FACULTY',
        'CLASS_ADVISOR',
        'SECURITY',
        'STUDENT',
        'PARENT',
      ],
      index: true,
    },
    additionalRoles: [
      {
        type: String,
        enum: [
          'SUPER_ADMIN',
          'COLLEGE_ADMIN',
          'HOD',
          'FACULTY',
          'CLASS_ADVISOR',
          'SECURITY',
          'STUDENT',
          'PARENT',
        ],
      },
    ],
    permissions: [{ type: String }],
    status: { type: String, enum: ['active', 'inactive', 'locked'], default: 'active', index: true },
    mustChangePassword: { type: Boolean, default: false },
    failedLoginAttempts: { type: Number, default: 0 },
    lockedUntil: { type: Date },
    lastLoginAt: { type: Date },
    passwordResetToken: { type: String, select: false },
    passwordResetExpires: { type: Date, select: false },
    otpCode: { type: String, select: false },
    otpExpires: { type: Date, select: false },
  },
  { timestamps: true }
);

userSchema.index(
  { institutionId: 1, institutionalId: 1 },
  { unique: true, partialFilterExpression: { institutionalId: { $type: 'string' } } }
);
userSchema.index({ institutionId: 1, role: 1 });

userSchema.methods.comparePassword = async function (candidatePassword: string): Promise<boolean> {
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

export const User = mongoose.model<IUser>('User', userSchema);
