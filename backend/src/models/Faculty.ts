import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IFaculty extends Document {
  institutionId: Types.ObjectId;
  campusId?: Types.ObjectId;
  userId: Types.ObjectId;
  employeeId: string;
  fullName: string;
  profilePhoto?: string;
  email: string;
  phone: string;
  departmentId: Types.ObjectId;
  designation: string;
  subject?: string;
  qualification?: string;
  joiningDate?: Date;
  isClassAdvisor: boolean;
  isHod: boolean;
  employmentStatus: 'active' | 'on_leave' | 'inactive';
  createdAt: Date;
  updatedAt: Date;
}

const facultySchema = new Schema<IFaculty>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    campusId: { type: Schema.Types.ObjectId, ref: 'Campus' },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    employeeId: { type: String, required: true, trim: true },
    fullName: { type: String, required: true, trim: true },
    profilePhoto: { type: String },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true, index: true },
    designation: { type: String, required: true, trim: true },
    subject: { type: String, trim: true },
    qualification: { type: String, trim: true },
    joiningDate: { type: Date },
    isClassAdvisor: { type: Boolean, default: false },
    isHod: { type: Boolean, default: false },
    employmentStatus: {
      type: String,
      enum: ['active', 'on_leave', 'inactive'],
      default: 'active',
    },
  },
  { timestamps: true }
);

facultySchema.index({ institutionId: 1, employeeId: 1 }, { unique: true });

export const Faculty = mongoose.model<IFaculty>('Faculty', facultySchema);
