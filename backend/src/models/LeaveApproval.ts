import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ILeaveApproval extends Document {
  institutionId: Types.ObjectId;
  leaveApplicationId: Types.ObjectId;
  stage: 'PARENT' | 'CLASS_ADVISOR' | 'HOD' | 'ADMIN';
  reviewerUserId: Types.ObjectId;
  action: 'CONFIRMED' | 'APPROVED' | 'REJECTED' | 'REQUESTED_INFO' | 'ESCALATED';
  remarks?: string;
  actionAt: Date;
  createdAt: Date;
}

const leaveApprovalSchema = new Schema<ILeaveApproval>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    leaveApplicationId: {
      type: Schema.Types.ObjectId,
      ref: 'LeaveApplication',
      required: true,
      index: true,
    },
    stage: {
      type: String,
      enum: ['PARENT', 'CLASS_ADVISOR', 'HOD', 'ADMIN'],
      required: true,
    },
    reviewerUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    action: {
      type: String,
      enum: ['CONFIRMED', 'APPROVED', 'REJECTED', 'REQUESTED_INFO', 'ESCALATED'],
      required: true,
    },
    remarks: { type: String },
    actionAt: { type: Date, default: Date.now },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const LeaveApproval = mongoose.model<ILeaveApproval>('LeaveApproval', leaveApprovalSchema);
