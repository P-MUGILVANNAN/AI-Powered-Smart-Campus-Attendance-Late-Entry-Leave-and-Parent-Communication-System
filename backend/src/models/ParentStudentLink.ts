import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IParentStudentLink extends Document {
  institutionId: Types.ObjectId;
  parentId: Types.ObjectId;
  studentId: Types.ObjectId;
  relationship: 'Father' | 'Mother' | 'Guardian' | 'Other';
  isPrimary: boolean;
  canApproveLeave: boolean;
  receiveAlerts: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const parentStudentLinkSchema = new Schema<IParentStudentLink>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    parentId: { type: Schema.Types.ObjectId, ref: 'Parent', required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    relationship: {
      type: String,
      enum: ['Father', 'Mother', 'Guardian', 'Other'],
      default: 'Guardian',
    },
    isPrimary: { type: Boolean, default: true },
    canApproveLeave: { type: Boolean, default: true },
    receiveAlerts: { type: Boolean, default: true },
  },
  { timestamps: true }
);

parentStudentLinkSchema.index({ parentId: 1, studentId: 1 }, { unique: true });

export const ParentStudentLink = mongoose.model<IParentStudentLink>(
  'ParentStudentLink',
  parentStudentLinkSchema
);
