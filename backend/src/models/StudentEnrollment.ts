import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IStudentEnrollment extends Document {
  institutionId: Types.ObjectId;
  studentId: Types.ObjectId;
  departmentId: Types.ObjectId;
  programmeId: Types.ObjectId;
  academicYearId: Types.ObjectId;
  semesterId: Types.ObjectId;
  sectionId: Types.ObjectId;
  rollNumber: string;
  enrollmentDate: Date;
  status: 'active' | 'promoted' | 'transferred' | 'completed';
  remarks?: string;
  createdAt: Date;
  updatedAt: Date;
}

const studentEnrollmentSchema = new Schema<IStudentEnrollment>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true },
    programmeId: { type: Schema.Types.ObjectId, ref: 'Programme', required: true },
    academicYearId: { type: Schema.Types.ObjectId, ref: 'AcademicYear', required: true },
    semesterId: { type: Schema.Types.ObjectId, ref: 'Semester', required: true },
    sectionId: { type: Schema.Types.ObjectId, ref: 'Section', required: true },
    rollNumber: { type: String, required: true },
    enrollmentDate: { type: Date, default: Date.now },
    status: {
      type: String,
      enum: ['active', 'promoted', 'transferred', 'completed'],
      default: 'active',
    },
    remarks: { type: String },
  },
  { timestamps: true }
);

studentEnrollmentSchema.index(
  { studentId: 1, academicYearId: 1, semesterId: 1, sectionId: 1 },
  { unique: true }
);

export const StudentEnrollment = mongoose.model<IStudentEnrollment>(
  'StudentEnrollment',
  studentEnrollmentSchema
);
