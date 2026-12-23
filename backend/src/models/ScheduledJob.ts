import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IScheduledJob extends Document {
  institutionId?: Types.ObjectId;
  jobName: string;
  cronExpression: string;
  lastRunAt?: Date;
  lastStatus: 'SUCCESS' | 'FAILED' | 'RUNNING' | 'IDLE';
  lastDurationMs?: number;
  lastSummary?: string;
  errorMessage?: string;
  isEnabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const scheduledJobSchema = new Schema<IScheduledJob>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', index: true },
    jobName: { type: String, required: true, unique: true },
    cronExpression: { type: String, required: true },
    lastRunAt: { type: Date },
    lastStatus: {
      type: String,
      enum: ['SUCCESS', 'FAILED', 'RUNNING', 'IDLE'],
      default: 'IDLE',
    },
    lastDurationMs: { type: Number },
    lastSummary: { type: String },
    errorMessage: { type: String },
    isEnabled: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const ScheduledJob = mongoose.model<IScheduledJob>('ScheduledJob', scheduledJobSchema);
