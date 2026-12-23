import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IGateEntry extends Document {
  institutionId: Types.ObjectId;
  campusId?: Types.ObjectId;
  studentId: Types.ObjectId;
  registerNumber: string;
  entryType: 'ENTRY' | 'EXIT';
  timestamp: Date;
  dateString: string;
  isLate: boolean;
  lateMinutes: number;
  gatePassId?: Types.ObjectId;
  recordedByUserId: Types.ObjectId;
  verificationMethod: 'QR_SCAN' | 'REGISTER_SEARCH' | 'MANUAL';
  remarks?: string;
  createdAt: Date;
  updatedAt: Date;
}

const gateEntrySchema = new Schema<IGateEntry>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    campusId: { type: Schema.Types.ObjectId, ref: 'Campus' },
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    registerNumber: { type: String, required: true, index: true },
    entryType: { type: String, enum: ['ENTRY', 'EXIT'], required: true },
    timestamp: { type: Date, default: Date.now, index: true },
    dateString: { type: String, required: true, index: true },
    isLate: { type: Boolean, default: false, index: true },
    lateMinutes: { type: Number, default: 0 },
    gatePassId: { type: Schema.Types.ObjectId, ref: 'GatePass' },
    recordedByUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    verificationMethod: {
      type: String,
      enum: ['QR_SCAN', 'REGISTER_SEARCH', 'MANUAL'],
      default: 'QR_SCAN',
    },
    remarks: { type: String },
  },
  { timestamps: true }
);

gateEntrySchema.index({ institutionId: 1, dateString: 1, entryType: 1 });

export const GateEntry = mongoose.model<IGateEntry>('GateEntry', gateEntrySchema);
