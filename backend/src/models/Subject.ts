import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ISubject extends Document {
  institutionId: Types.ObjectId;
  departmentId: Types.ObjectId;
  programmeId: Types.ObjectId;
  semesterNumber: number;
  name: string;
  code: string;
  subjectType: 'THEORY' | 'LAB' | 'ELECTIVE' | 'PROJECT' | 'SEMINAR';
  credits: number;
  weeklyPeriods: number;
  attendanceRequirement: number;
  status: 'active' | 'inactive';
  createdAt: Date;
  updatedAt: Date;
}

const subjectSchema = new Schema<ISubject>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true, index: true },
    programmeId: { type: Schema.Types.ObjectId, ref: 'Programme', required: true },
    semesterNumber: { type: Number, required: true, min: 1, max: 12 },
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, uppercase: true, trim: true },
    subjectType: {
      type: String,
      enum: ['THEORY', 'LAB', 'ELECTIVE', 'PROJECT', 'SEMINAR'],
      default: 'THEORY',
    },
    credits: { type: Number, default: 3, min: 0, max: 10 },
    weeklyPeriods: { type: Number, default: 4, min: 1, max: 20 },
    attendanceRequirement: { type: Number, default: 75, min: 0, max: 100 },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  },
  { timestamps: true }
);

subjectSchema.index({ institutionId: 1, code: 1 }, { unique: true });

export const Subject = mongoose.model<ISubject>('Subject', subjectSchema);
