import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IAttendancePolicy extends Document {
  institutionId: Types.ObjectId;
  minimumAttendancePercentage: number;
  lateCountsAsPresent: boolean;
  lateWeight: number;
  approvedLeaveCountsAsAttended: boolean;
  medicalLeaveCountsAsAttended: boolean;
  onDutyCountsAsAttended: boolean;
  excludeExcusedFromDenominator: boolean;
  qrExpirySeconds: number;
  qrRotationSeconds: number;
  attendanceWindowMinutes: number;
  enableLocationVerification: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const attendancePolicySchema = new Schema<IAttendancePolicy>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, unique: true },
    minimumAttendancePercentage: { type: Number, default: 75, min: 0, max: 100 },
    lateCountsAsPresent: { type: Boolean, default: true },
    lateWeight: { type: Number, default: 1.0, min: 0, max: 1 },
    approvedLeaveCountsAsAttended: { type: Boolean, default: false },
    medicalLeaveCountsAsAttended: { type: Boolean, default: true },
    onDutyCountsAsAttended: { type: Boolean, default: true },
    excludeExcusedFromDenominator: { type: Boolean, default: true },
    qrExpirySeconds: { type: Number, default: 60 },
    qrRotationSeconds: { type: Number, default: 20 },
    attendanceWindowMinutes: { type: Number, default: 15 },
    enableLocationVerification: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const AttendancePolicy = mongoose.model<IAttendancePolicy>(
  'AttendancePolicy',
  attendancePolicySchema
);
