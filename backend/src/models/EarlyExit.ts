import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IEarlyExit extends Document {
  institutionId: Types.ObjectId;
  studentId: Types.ObjectId;
  departmentId: Types.ObjectId;
  sectionId: Types.ObjectId;
  gatePassId: Types.ObjectId;
  date: Date;
  dateString: string;
  exitTime: Date;
  returnTime?: Date;
  reason: string;
  recordedByUserId: Types.ObjectId;
  parentNotified: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const earlyExitSchema = new Schema<IEarlyExit>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true },
    sectionId: { type: Schema.Types.ObjectId, ref: 'Section', required: true },
    gatePassId: { type: Schema.Types.ObjectId, ref: 'GatePass', required: true, unique: true },
    date: { type: Date, required: true, index: true },
    dateString: { type: String, required: true, index: true },
    exitTime: { type: Date, required: true },
    returnTime: { type: Date },
    reason: { type: String, required: true },
    recordedByUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    parentNotified: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const EarlyExit = mongoose.model<IEarlyExit>('EarlyExit', earlyExitSchema);
