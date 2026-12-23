import mongoose, { Document, Schema, Types } from 'mongoose';

export type LeaveApplicationStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'PENDING_PARENT'
  | 'PENDING_ADVISOR'
  | 'PENDING_HOD'
  | 'APPROVED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'WITHDRAWN';

export interface ILeaveApplication extends Document {
  institutionId: Types.ObjectId;
  studentId: Types.ObjectId;
  departmentId: Types.ObjectId;
  semesterId: Types.ObjectId;
  sectionId: Types.ObjectId;
  leaveTypeId: Types.ObjectId;
  leaveTypeName: string;
  fromDate: Date;
  toDate: Date;
  durationType: 'FULL_DAY' | 'HALF_DAY_FN' | 'HALF_DAY_AN';
  applicablePeriods: number[];
  totalDays: number;
  reason: string;
  supportingDocumentUrl?: string;
  emergencyContact?: string;
  parentConfirmationRequired: boolean;
  parentConfirmed: boolean;
  parentConfirmedAt?: Date;
  parentConfirmedByUserId?: Types.ObjectId;
  requiresHodApproval: boolean;
  status: LeaveApplicationStatus;
  rejectionReason?: string;
  additionalInfoRequested?: string;
  applicationDate: Date;
  decidedAt?: Date;
  decidedByUserId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const leaveApplicationSchema = new Schema<ILeaveApplication>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true, index: true },
    semesterId: { type: Schema.Types.ObjectId, ref: 'Semester', required: true },
    sectionId: { type: Schema.Types.ObjectId, ref: 'Section', required: true },
    leaveTypeId: { type: Schema.Types.ObjectId, ref: 'LeaveType', required: true },
    leaveTypeName: { type: String, required: true },
    fromDate: { type: Date, required: true, index: true },
    toDate: { type: Date, required: true, index: true },
    durationType: {
      type: String,
      enum: ['FULL_DAY', 'HALF_DAY_FN', 'HALF_DAY_AN'],
      default: 'FULL_DAY',
    },
    applicablePeriods: [{ type: Number }],
    totalDays: { type: Number, required: true, min: 0.5 },
    reason: { type: String, required: true, trim: true },
    supportingDocumentUrl: { type: String },
    emergencyContact: { type: String },
    parentConfirmationRequired: { type: Boolean, default: true },
    parentConfirmed: { type: Boolean, default: false },
    parentConfirmedAt: { type: Date },
    parentConfirmedByUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    requiresHodApproval: { type: Boolean, default: false },
    status: {
      type: String,
      enum: [
        'DRAFT',
        'SUBMITTED',
        'PENDING_PARENT',
        'PENDING_ADVISOR',
        'PENDING_HOD',
        'APPROVED',
        'REJECTED',
        'CANCELLED',
        'WITHDRAWN',
      ],
      default: 'SUBMITTED',
      index: true,
    },
    rejectionReason: { type: String },
    additionalInfoRequested: { type: String },
    applicationDate: { type: Date, default: Date.now },
    decidedAt: { type: Date },
    decidedByUserId: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

leaveApplicationSchema.index({ institutionId: 1, studentId: 1, fromDate: 1, toDate: 1 });

export const LeaveApplication = mongoose.model<ILeaveApplication>(
  'LeaveApplication',
  leaveApplicationSchema
);
