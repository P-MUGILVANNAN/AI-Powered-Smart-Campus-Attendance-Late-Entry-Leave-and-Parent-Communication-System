import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IAttendancePrediction extends Document {
  institutionId: Types.ObjectId;
  studentId: Types.ObjectId;
  semesterId: Types.ObjectId;
  currentAttendance: number;
  predicted7Days: number;
  predicted30Days: number;
  predictedEndOfSemester: number;
  trend: 'IMPROVING' | 'STABLE' | 'DECLINING';
  expectedShortage: boolean;
  uncertaintyMargin: number;
  modelVersion: string;
  predictedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const attendancePredictionSchema = new Schema<IAttendancePrediction>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    semesterId: { type: Schema.Types.ObjectId, ref: 'Semester', required: true },
    currentAttendance: { type: Number, required: true },
    predicted7Days: { type: Number, required: true, min: 0, max: 100 },
    predicted30Days: { type: Number, required: true, min: 0, max: 100 },
    predictedEndOfSemester: { type: Number, required: true, min: 0, max: 100 },
    trend: { type: String, enum: ['IMPROVING', 'STABLE', 'DECLINING'], default: 'STABLE' },
    expectedShortage: { type: Boolean, default: false },
    uncertaintyMargin: { type: Number, default: 0 },
    modelVersion: { type: String, required: true },
    predictedAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

export const AttendancePrediction = mongoose.model<IAttendancePrediction>(
  'AttendancePrediction',
  attendancePredictionSchema
);
