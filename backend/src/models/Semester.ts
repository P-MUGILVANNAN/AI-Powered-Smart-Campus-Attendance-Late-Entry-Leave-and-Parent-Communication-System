import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ISemester extends Document {
  institutionId: Types.ObjectId;
  academicYearId: Types.ObjectId;
  name: string;
  number: number;
  startDate: Date;
  endDate: Date;
  isCurrent: boolean;
  status: 'active' | 'completed' | 'upcoming';
  createdAt: Date;
  updatedAt: Date;
}

const semesterSchema = new Schema<ISemester>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    academicYearId: { type: Schema.Types.ObjectId, ref: 'AcademicYear', required: true, index: true },
    name: { type: String, required: true, trim: true },
    number: { type: Number, required: true, min: 1, max: 12 },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    isCurrent: { type: Boolean, default: false, index: true },
    status: { type: String, enum: ['active', 'completed', 'upcoming'], default: 'active' },
  },
  { timestamps: true }
);

semesterSchema.index({ institutionId: 1, academicYearId: 1, number: 1 }, { unique: true });

export const Semester = mongoose.model<ISemester>('Semester', semesterSchema);
