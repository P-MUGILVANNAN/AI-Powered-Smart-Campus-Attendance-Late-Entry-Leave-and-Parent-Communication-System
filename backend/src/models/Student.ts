import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IStudent extends Document {
  institutionId: Types.ObjectId;
  campusId?: Types.ObjectId;
  userId: Types.ObjectId;
  studentIdCode: string;
  registerNumber: string;
  rollNumber: string;
  admissionNumber: string;
  fullName: string;
  profilePhoto?: string;
  dateOfBirth?: Date;
  gender?: 'Male' | 'Female' | 'Other';
  email: string;
  mobileNumber: string;
  address?: string;
  departmentId: Types.ObjectId;
  programmeId: Types.ObjectId;
  academicYearId: Types.ObjectId;
  batchId?: Types.ObjectId;
  semesterId: Types.ObjectId;
  currentSemesterNumber: number;
  sectionId: Types.ObjectId;
  admissionDate?: Date;
  parentName?: string;
  parentRelationship?: string;
  parentMobileNumber?: string;
  parentEmail?: string;
  emergencyContact?: string;
  transportType: 'DAY_SCHOLAR' | 'COLLEGE_BUS' | 'HOSTELLER' | 'OTHER';
  hostelStatus: boolean;
  qrIdToken: string;
  accountStatus: 'active' | 'inactive' | 'graduated' | 'suspended';
  createdAt: Date;
  updatedAt: Date;
}

const studentSchema = new Schema<IStudent>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    campusId: { type: Schema.Types.ObjectId, ref: 'Campus' },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    studentIdCode: { type: String, required: true, trim: true },
    registerNumber: { type: String, required: true, trim: true },
    rollNumber: { type: String, required: true, trim: true },
    admissionNumber: { type: String, required: true, trim: true },
    fullName: { type: String, required: true, trim: true, index: true },
    profilePhoto: { type: String },
    dateOfBirth: { type: Date },
    gender: { type: String, enum: ['Male', 'Female', 'Other'] },
    email: { type: String, required: true, lowercase: true, trim: true },
    mobileNumber: { type: String, required: true, trim: true },
    address: { type: String, trim: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true, index: true },
    programmeId: { type: Schema.Types.ObjectId, ref: 'Programme', required: true },
    academicYearId: { type: Schema.Types.ObjectId, ref: 'AcademicYear', required: true },
    batchId: { type: Schema.Types.ObjectId, ref: 'Batch' },
    semesterId: { type: Schema.Types.ObjectId, ref: 'Semester', required: true, index: true },
    currentSemesterNumber: { type: Number, default: 1 },
    sectionId: { type: Schema.Types.ObjectId, ref: 'Section', required: true, index: true },
    admissionDate: { type: Date },
    parentName: { type: String, trim: true },
    parentRelationship: { type: String, trim: true },
    parentMobileNumber: { type: String, trim: true },
    parentEmail: { type: String, lowercase: true, trim: true },
    emergencyContact: { type: String, trim: true },
    transportType: {
      type: String,
      enum: ['DAY_SCHOLAR', 'COLLEGE_BUS', 'HOSTELLER', 'OTHER'],
      default: 'DAY_SCHOLAR',
    },
    hostelStatus: { type: Boolean, default: false },
    qrIdToken: { type: String, required: true, unique: true },
    accountStatus: {
      type: String,
      enum: ['active', 'inactive', 'graduated', 'suspended'],
      default: 'active',
      index: true,
    },
  },
  { timestamps: true }
);

studentSchema.index({ institutionId: 1, registerNumber: 1 }, { unique: true });
studentSchema.index({ institutionId: 1, studentIdCode: 1 }, { unique: true });
studentSchema.index({ institutionId: 1, departmentId: 1, sectionId: 1 });

export const Student = mongoose.model<IStudent>('Student', studentSchema);
