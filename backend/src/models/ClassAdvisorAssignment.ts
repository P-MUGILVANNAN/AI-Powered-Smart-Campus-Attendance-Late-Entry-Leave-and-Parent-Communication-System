import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IClassAdvisorAssignment extends Document {
  institutionId: Types.ObjectId;
  facultyId: Types.ObjectId;
  departmentId: Types.ObjectId;
  academicYearId: Types.ObjectId;
  semesterId: Types.ObjectId;
  sectionId: Types.ObjectId;
  isPrimary: boolean;
  status: 'active' | 'inactive';
  createdAt: Date;
  updatedAt: Date;
}

const classAdvisorAssignmentSchema = new Schema<IClassAdvisorAssignment>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    facultyId: { type: Schema.Types.ObjectId, ref: 'Faculty', required: true, index: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true },
    academicYearId: { type: Schema.Types.ObjectId, ref: 'AcademicYear', required: true },
    semesterId: { type: Schema.Types.ObjectId, ref: 'Semester', required: true },
    sectionId: { type: Schema.Types.ObjectId, ref: 'Section', required: true, index: true },
    isPrimary: { type: Boolean, default: true },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  },
  { timestamps: true }
);

classAdvisorAssignmentSchema.index(
  { institutionId: 1, academicYearId: 1, semesterId: 1, sectionId: 1, facultyId: 1 },
  { unique: true }
);

export const ClassAdvisorAssignment = mongoose.model<IClassAdvisorAssignment>(
  'ClassAdvisorAssignment',
  classAdvisorAssignmentSchema
);
