import mongoose, { Document, Schema, Types } from 'mongoose';

export type LateReasonCategory =
  | 'Transport delay'
  | 'Traffic'
  | 'Health issue'
  | 'Personal reason'
  | 'Family emergency'
  | 'College bus delay'
  | 'Other';

export interface ILateEntry extends Document {
  institutionId: Types.ObjectId;
  studentId: Types.ObjectId;
  departmentId: Types.ObjectId;
  sectionId: Types.ObjectId;
  gateEntryId?: Types.ObjectId;
  registerNumber: string;
  date: Date;
  dateString: string;
  expectedArrivalTime: string; // HH:mm
  actualArrivalTime: Date;
  lateDurationMinutes: number;
  reason: LateReasonCategory;
  remarks?: string;
  recordedByUserId: Types.ObjectId;
  notificationStatus: 'PENDING' | 'SENT' | 'DELIVERED' | 'FAILED';
  parentAcknowledged: boolean;
  parentAcknowledgedAt?: Date;
  escalationLevel: 'INFO' | 'WARNING' | 'ADVISOR_REVIEW' | 'HOD_REVIEW';
  monthlyCountAtTime: number;
  createdAt: Date;
  updatedAt: Date;
}

const lateEntrySchema = new Schema<ILateEntry>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true, index: true },
    sectionId: { type: Schema.Types.ObjectId, ref: 'Section', required: true },
    gateEntryId: { type: Schema.Types.ObjectId, ref: 'GateEntry' },
    registerNumber: { type: String, required: true },
    date: { type: Date, required: true, index: true },
    dateString: { type: String, required: true, index: true },
    expectedArrivalTime: { type: String, required: true },
    actualArrivalTime: { type: Date, required: true },
    lateDurationMinutes: { type: Number, required: true, min: 1 },
    reason: {
      type: String,
      enum: [
        'Transport delay',
        'Traffic',
        'Health issue',
        'Personal reason',
        'Family emergency',
        'College bus delay',
        'Other',
      ],
      default: 'Other',
    },
    remarks: { type: String },
    recordedByUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    notificationStatus: {
      type: String,
      enum: ['PENDING', 'SENT', 'DELIVERED', 'FAILED'],
      default: 'PENDING',
    },
    parentAcknowledged: { type: Boolean, default: false },
    parentAcknowledgedAt: { type: Date },
    escalationLevel: {
      type: String,
      enum: ['INFO', 'WARNING', 'ADVISOR_REVIEW', 'HOD_REVIEW'],
      default: 'INFO',
    },
    monthlyCountAtTime: { type: Number, default: 1 },
  },
  { timestamps: true }
);

lateEntrySchema.index({ institutionId: 1, studentId: 1, dateString: 1 });

export const LateEntry = mongoose.model<ILateEntry>('LateEntry', lateEntrySchema);
