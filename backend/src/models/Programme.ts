import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IProgramme extends Document {
  institutionId: Types.ObjectId;
  departmentId: Types.ObjectId;
  name: string;
  code: string;
  degreeType: 'UG' | 'PG' | 'DIPLOMA' | 'PHD';
  durationYears: number;
  totalSemesters: number;
  status: 'active' | 'inactive';
  createdAt: Date;
  updatedAt: Date;
}

const programmeSchema = new Schema<IProgramme>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true, index: true },
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, uppercase: true, trim: true },
    degreeType: { type: String, enum: ['UG', 'PG', 'DIPLOMA', 'PHD'], default: 'UG' },
    durationYears: { type: Number, required: true, min: 1, max: 6 },
    totalSemesters: { type: Number, required: true, min: 1, max: 12 },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  },
  { timestamps: true }
);

programmeSchema.index({ institutionId: 1, code: 1 }, { unique: true });

export const Programme = mongoose.model<IProgramme>('Programme', programmeSchema);
