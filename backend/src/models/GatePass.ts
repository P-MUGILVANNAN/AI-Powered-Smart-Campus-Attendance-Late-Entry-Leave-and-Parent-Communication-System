import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IGatePass extends Document {
  institutionId: Types.ObjectId;
  studentId: Types.ObjectId;
  departmentId: Types.ObjectId;
  sectionId: Types.ObjectId;
  date: Date;
  dateString: string;
  requestedExitTime: string;
  expectedReturnTime?: string;
  reason: string;
  supportingDocumentUrl?: string;
  parentConfirmed: boolean;
  parentConfirmedAt?: Date;
  status:
    | 'PENDING_PARENT'
    | 'PENDING_ADVISOR'
    | 'PENDING_HOD'
    | 'APPROVED'
    | 'REJECTED'
    | 'USED'
    | 'CLOSED'
    | 'EXPIRED'
    | 'CANCELLED';
  approvedByUserId?: Types.ObjectId;
  approvedAt?: Date;
  rejectionReason?: string;
  passCode: string;
  qrToken: string;
  expiresAt: Date;
  actualExitTime?: Date;
  actualReturnTime?: Date;
  verifiedBySecurityId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const gatePassSchema = new Schema<IGatePass>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true },
    sectionId: { type: Schema.Types.ObjectId, ref: 'Section', required: true },
    date: { type: Date, required: true, index: true },
    dateString: { type: String, required: true, index: true },
    requestedExitTime: { type: String, required: true },
    expectedReturnTime: { type: String },
    reason: { type: String, required: true, trim: true },
    supportingDocumentUrl: { type: String },
    parentConfirmed: { type: Boolean, default: false },
    parentConfirmedAt: { type: Date },
    status: {
      type: String,
      enum: [
        'PENDING_PARENT',
        'PENDING_ADVISOR',
        'PENDING_HOD',
        'APPROVED',
        'REJECTED',
        'USED',
        'CLOSED',
        'EXPIRED',
        'CANCELLED',
      ],
      default: 'PENDING_ADVISOR',
      index: true,
    },
    approvedByUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    approvedAt: { type: Date },
    rejectionReason: { type: String },
    passCode: { type: String, required: true, unique: true },
    qrToken: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true, index: true },
    actualExitTime: { type: Date },
    actualReturnTime: { type: Date },
    verifiedBySecurityId: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const GatePass = mongoose.model<IGatePass>('GatePass', gatePassSchema);
