import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ICounsellingRecord extends Document {
  institutionId: Types.ObjectId;
  studentId: Types.ObjectId;
  departmentId: Types.ObjectId;
  advisorUserId: Types.ObjectId;
  concernCategory:
    | 'ATTENDANCE_SHORTAGE'
    | 'REPEATED_LATE_ENTRY'
    | 'CONSECUTIVE_ABSENCE'
    | 'ACADEMIC_PERFORMANCE'
    | 'PERSONAL_SUPPORT'
    | 'OTHER';
  attendanceConcern?: string;
  discussionSummary: string;
  actionPlan: string;
  followUpDate?: Date;
  parentCommunicationNotes?: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'FOLLOW_UP_SCHEDULED' | 'RESOLVED' | 'ESCALATED';
  isConfidential: boolean;
  escalatedToHodUserId?: Types.ObjectId;
  resolvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const counsellingRecordSchema = new Schema<ICounsellingRecord>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true, index: true },
    advisorUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    concernCategory: {
      type: String,
      required: true,
      enum: [
        'ATTENDANCE_SHORTAGE',
        'REPEATED_LATE_ENTRY',
        'CONSECUTIVE_ABSENCE',
        'ACADEMIC_PERFORMANCE',
        'PERSONAL_SUPPORT',
        'OTHER',
      ],
    },
    attendanceConcern: { type: String },
    discussionSummary: { type: String, required: true },
    actionPlan: { type: String, required: true },
    followUpDate: { type: Date },
    parentCommunicationNotes: { type: String },
    status: {
      type: String,
      enum: ['OPEN', 'IN_PROGRESS', 'FOLLOW_UP_SCHEDULED', 'RESOLVED', 'ESCALATED'],
      default: 'OPEN',
      index: true,
    },
    isConfidential: { type: Boolean, default: true },
    escalatedToHodUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    resolvedAt: { type: Date },
  },
  { timestamps: true }
);

export const CounsellingRecord = mongoose.model<ICounsellingRecord>(
  'CounsellingRecord',
  counsellingRecordSchema
);
