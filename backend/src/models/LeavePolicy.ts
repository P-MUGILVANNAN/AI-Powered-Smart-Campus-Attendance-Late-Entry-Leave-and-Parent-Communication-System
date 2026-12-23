import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ILeavePolicy extends Document {
  institutionId: Types.ObjectId;
  hodEscalationDaysThreshold: number;
  requireParentConfirmation: boolean;
  maxLeaveDurationDays: number;
  allowBackdatedLeaveDays: number;
  requireDocumentForMedicalDays: number;
  createdAt: Date;
  updatedAt: Date;
}

const leavePolicySchema = new Schema<ILeavePolicy>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, unique: true },
    hodEscalationDaysThreshold: { type: Number, default: 2 },
    requireParentConfirmation: { type: Boolean, default: true },
    maxLeaveDurationDays: { type: Number, default: 30 },
    allowBackdatedLeaveDays: { type: Number, default: 3 },
    requireDocumentForMedicalDays: { type: Number, default: 2 },
  },
  { timestamps: true }
);

export const LeavePolicy = mongoose.model<ILeavePolicy>('LeavePolicy', leavePolicySchema);
