import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ILateEntryPolicy extends Document {
  institutionId: Types.ObjectId;
  campusOpeningTime: string;
  collegeStartTime: string;
  gracePeriodMinutes: number;
  timezone: string;
  warningThresholdMonthly: number;
  advisorReviewThresholdMonthly: number;
  hodReviewThresholdMonthly: number;
  notifyParentOnLate: boolean;
  notifyAdvisorOnLate: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const lateEntryPolicySchema = new Schema<ILateEntryPolicy>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, unique: true },
    campusOpeningTime: { type: String, default: '07:30' },
    collegeStartTime: { type: String, default: '09:00' },
    gracePeriodMinutes: { type: Number, default: 10 },
    timezone: { type: String, default: 'Asia/Kolkata' },
    warningThresholdMonthly: { type: Number, default: 3 },
    advisorReviewThresholdMonthly: { type: Number, default: 5 },
    hodReviewThresholdMonthly: { type: Number, default: 7 },
    notifyParentOnLate: { type: Boolean, default: true },
    notifyAdvisorOnLate: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const LateEntryPolicy = mongoose.model<ILateEntryPolicy>(
  'LateEntryPolicy',
  lateEntryPolicySchema
);
