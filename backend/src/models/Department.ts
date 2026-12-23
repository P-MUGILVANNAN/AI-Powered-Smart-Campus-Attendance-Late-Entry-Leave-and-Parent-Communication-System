import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IDepartment extends Document {
  institutionId: Types.ObjectId;
  campusId?: Types.ObjectId;
  name: string;
  code: string;
  description?: string;
  hodUserId?: Types.ObjectId;
  contactEmail?: string;
  contactNumber?: string;
  status: 'active' | 'inactive';
  createdAt: Date;
  updatedAt: Date;
}

const departmentSchema = new Schema<IDepartment>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    campusId: { type: Schema.Types.ObjectId, ref: 'Campus' },
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, uppercase: true, trim: true },
    description: { type: String, trim: true },
    hodUserId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    contactEmail: { type: String, lowercase: true, trim: true },
    contactNumber: { type: String, trim: true },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  },
  { timestamps: true }
);

departmentSchema.index({ institutionId: 1, code: 1 }, { unique: true });

export const Department = mongoose.model<IDepartment>('Department', departmentSchema);
