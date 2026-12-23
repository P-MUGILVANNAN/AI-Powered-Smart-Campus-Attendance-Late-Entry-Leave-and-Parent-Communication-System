import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IQRSession extends Document {
  institutionId: Types.ObjectId;
  attendanceSessionId: Types.ObjectId;
  facultyId: Types.ObjectId;
  currentToken: string;
  previousToken?: string;
  rotationIntervalSeconds: number;
  expiresAt: Date;
  isActive: boolean;
  scanAttempts: number;
  invalidScanAttempts: number;
  createdAt: Date;
  updatedAt: Date;
}

const qrSessionSchema = new Schema<IQRSession>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    attendanceSessionId: {
      type: Schema.Types.ObjectId,
      ref: 'AttendanceSession',
      required: true,
      unique: true,
    },
    facultyId: { type: Schema.Types.ObjectId, ref: 'Faculty', required: true },
    currentToken: { type: String, required: true, index: true },
    previousToken: { type: String },
    rotationIntervalSeconds: { type: Number, default: 20 },
    expiresAt: { type: Date, required: true, index: true },
    isActive: { type: Boolean, default: true, index: true },
    scanAttempts: { type: Number, default: 0 },
    invalidScanAttempts: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const QRSession = mongoose.model<IQRSession>('QRSession', qrSessionSchema);
