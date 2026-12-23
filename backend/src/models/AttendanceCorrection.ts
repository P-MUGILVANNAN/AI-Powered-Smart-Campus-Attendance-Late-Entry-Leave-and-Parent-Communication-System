import mongoose, { Document, Schema, Types } from 'mongoose';
import { AttendanceStatusType } from './AttendanceRecord';

export interface IAttendanceCorrection extends Document {
  institutionId: Types.ObjectId;
  attendanceRecordId: Types.ObjectId;
  sessionId: Types.ObjectId;
  studentId: Types.ObjectId;
  requestedByUserId: Types.ObjectId;
  originalStatus: AttendanceStatusType;
  requestedStatus: AttendanceStatusType;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewedByUserId?: Types.ObjectId;
  reviewedAt?: Date;
  reviewRemarks?: string;
  createdAt: Date;
  updatedAt: Date;
}

const attendanceCorrectionSchema = new Schema<IAttendanceCorrection>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    attendanceRecordId: {
      type: Schema.Types.ObjectId,
      ref: 'AttendanceRecord',
      required: true,
      index: true,
    },
    sessionId: { type: Schema.Types.ObjectId, ref: 'AttendanceSession', required: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    requestedByUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    originalStatus: {
      type: String,
      required: true,
      enum: ['PRESENT', 'ABSENT', 'LATE', 'APPROVED_LEAVE', 'ON_DUTY', 'MEDICAL_LEAVE', 'EXCUSED'],
    },
    requestedStatus: {
      type: String,
      required: true,
      enum: ['PRESENT', 'ABSENT', 'LATE', 'APPROVED_LEAVE', 'ON_DUTY', 'MEDICAL_LEAVE', 'EXCUSED'],
    },
    reason: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED'],
      default: 'PENDING',
      index: true,
    },
    reviewedByUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
    reviewRemarks: { type: String },
  },
  { timestamps: true }
);

export const AttendanceCorrection = mongoose.model<IAttendanceCorrection>(
  'AttendanceCorrection',
  attendanceCorrectionSchema
);
