import mongoose, { Document, Schema } from 'mongoose';

export type RoleName =
  | 'SUPER_ADMIN'
  | 'COLLEGE_ADMIN'
  | 'HOD'
  | 'FACULTY'
  | 'CLASS_ADVISOR'
  | 'SECURITY'
  | 'STUDENT'
  | 'PARENT';

export interface IRole extends Document {
  name: RoleName;
  displayName: string;
  description: string;
  permissions: string[];
  isSystemRole: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const roleSchema = new Schema<IRole>(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      enum: [
        'SUPER_ADMIN',
        'COLLEGE_ADMIN',
        'HOD',
        'FACULTY',
        'CLASS_ADVISOR',
        'SECURITY',
        'STUDENT',
        'PARENT',
      ],
    },
    displayName: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    permissions: [{ type: String, trim: true }],
    isSystemRole: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Role = mongoose.model<IRole>('Role', roleSchema);
