import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ILeaveType extends Document {
  institutionId: Types.ObjectId;
  name: string;
  code: string;
  requiresDocument: boolean;
  requiresParentConfirmation: boolean;
  countsAsAttended: boolean;
  maxConsecutiveDays?: number;
  annualQuota?: number;
  status: 'active' | 'inactive';
  createdAt: Date;
  updatedAt: Date;
}

const leaveTypeSchema = new Schema<ILeaveType>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, uppercase: true, trim: true },
    requiresDocument: { type: Boolean, default: false },
    requiresParentConfirmation: { type: Boolean, default: true },
    countsAsAttended: { type: Boolean, default: false },
    maxConsecutiveDays: { type: Number },
    annualQuota: { type: Number },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  },
  { timestamps: true }
);

leaveTypeSchema.index({ institutionId: 1, code: 1 }, { unique: true });

export const LeaveType = mongoose.model<ILeaveType>('LeaveType', leaveTypeSchema);
