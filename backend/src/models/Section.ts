import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ISection extends Document {
  institutionId: Types.ObjectId;
  departmentId: Types.ObjectId;
  programmeId: Types.ObjectId;
  batchId?: Types.ObjectId;
  semesterId: Types.ObjectId;
  name: string;
  capacity: number;
  classroomId?: Types.ObjectId;
  status: 'active' | 'inactive';
  createdAt: Date;
  updatedAt: Date;
}

const sectionSchema = new Schema<ISection>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true, index: true },
    programmeId: { type: Schema.Types.ObjectId, ref: 'Programme', required: true },
    batchId: { type: Schema.Types.ObjectId, ref: 'Batch' },
    semesterId: { type: Schema.Types.ObjectId, ref: 'Semester', required: true, index: true },
    name: { type: String, required: true, uppercase: true, trim: true },
    capacity: { type: Number, default: 60 },
    classroomId: { type: Schema.Types.ObjectId, ref: 'Classroom' },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  },
  { timestamps: true }
);

sectionSchema.index(
  { institutionId: 1, departmentId: 1, semesterId: 1, name: 1 },
  { unique: true }
);

export const Section = mongoose.model<ISection>('Section', sectionSchema);
