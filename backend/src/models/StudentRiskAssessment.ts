import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IStudentRiskAssessment extends Document {
  institutionId: Types.ObjectId;
  studentId: Types.ObjectId;
  departmentId: Types.ObjectId;
  semesterId: Types.ObjectId;
  riskCategory: 'Low Risk' | 'Moderate Risk' | 'High Risk' | 'Critical Risk' | 'Insufficient Data';
  shortageProbability: number;
  currentAttendancePercentage: number;
  contributingFactors: { factor: string; impact: string; value?: string | number }[];
  recommendedActions: string[];
  modelVersion: string;
  assessedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const studentRiskAssessmentSchema = new Schema<IStudentRiskAssessment>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true },
    semesterId: { type: Schema.Types.ObjectId, ref: 'Semester', required: true },
    riskCategory: {
      type: String,
      enum: ['Low Risk', 'Moderate Risk', 'High Risk', 'Critical Risk', 'Insufficient Data'],
      required: true,
      index: true,
    },
    shortageProbability: { type: Number, default: 0, min: 0, max: 1 },
    currentAttendancePercentage: { type: Number, required: true },
    contributingFactors: [
      {
        factor: { type: String },
        impact: { type: String },
        value: { type: Schema.Types.Mixed },
      },
    ],
    recommendedActions: [{ type: String }],
    modelVersion: { type: String, required: true },
    assessedAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

studentRiskAssessmentSchema.index({ studentId: 1, assessedAt: -1 });

export const StudentRiskAssessment = mongoose.model<IStudentRiskAssessment>(
  'StudentRiskAssessment',
  studentRiskAssessmentSchema
);
