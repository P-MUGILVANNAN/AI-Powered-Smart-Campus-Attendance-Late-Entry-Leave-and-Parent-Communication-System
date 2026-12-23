import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IAcademicYear extends Document {
  institutionId: Types.ObjectId;
  name: string;
  startDate: Date;
  endDate: Date;
  isCurrent: boolean;
  status: 'active' | 'completed' | 'upcoming';
  createdAt: Date;
  updatedAt: Date;
}

const academicYearSchema = new Schema<IAcademicYear>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    name: { type: String, required: true, trim: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    isCurrent: { type: Boolean, default: false, index: true },
    status: { type: String, enum: ['active', 'completed', 'upcoming'], default: 'active' },
  },
  { timestamps: true }
);

academicYearSchema.index({ institutionId: 1, name: 1 }, { unique: true });

export const AcademicYear = mongoose.model<IAcademicYear>('AcademicYear', academicYearSchema);
