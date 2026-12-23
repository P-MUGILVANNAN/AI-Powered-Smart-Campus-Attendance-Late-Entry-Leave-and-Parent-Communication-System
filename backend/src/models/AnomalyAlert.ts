import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IAnomalyAlert extends Document {
  institutionId: Types.ObjectId;
  studentId?: Types.ObjectId;
  facultyId?: Types.ObjectId;
  sessionId?: Types.ObjectId;
  anomalyType:
    | 'DUPLICATE_SUBMISSION'
    | 'REPEATED_INVALID_QR'
    | 'ATTENDANCE_DURING_LEAVE'
    | 'GATE_ATTENDANCE_CONFLICT'
    | 'OUTSIDE_TIME_WINDOW'
    | 'FREQUENT_CORRECTIONS'
    | 'UNUSUAL_PATTERN';
  severity: 'LOW' | 'MEDIUM' | 'HIGH';
  description: string;
  evidence: Record<string, unknown>;
  status: 'OPEN' | 'UNDER_REVIEW' | 'RESOLVED' | 'DISMISSED';
  reviewedByUserId?: Types.ObjectId;
  reviewedAt?: Date;
  reviewNotes?: string;
  detectedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const anomalyAlertSchema = new Schema<IAnomalyAlert>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', index: true },
    facultyId: { type: Schema.Types.ObjectId, ref: 'Faculty' },
    sessionId: { type: Schema.Types.ObjectId, ref: 'AttendanceSession' },
    anomalyType: {
      type: String,
      required: true,
      enum: [
        'DUPLICATE_SUBMISSION',
        'REPEATED_INVALID_QR',
        'ATTENDANCE_DURING_LEAVE',
        'GATE_ATTENDANCE_CONFLICT',
        'OUTSIDE_TIME_WINDOW',
        'FREQUENT_CORRECTIONS',
        'UNUSUAL_PATTERN',
      ],
    },
    severity: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH'], default: 'MEDIUM' },
    description: { type: String, required: true },
    evidence: { type: Schema.Types.Mixed, default: {} },
    status: {
      type: String,
      enum: ['OPEN', 'UNDER_REVIEW', 'RESOLVED', 'DISMISSED'],
      default: 'OPEN',
      index: true,
    },
    reviewedByUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
    reviewNotes: { type: String },
    detectedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const AnomalyAlert = mongoose.model<IAnomalyAlert>('AnomalyAlert', anomalyAlertSchema);
