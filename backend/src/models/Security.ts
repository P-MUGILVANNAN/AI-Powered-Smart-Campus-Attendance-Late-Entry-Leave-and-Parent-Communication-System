import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ISecurity extends Document {
  institutionId: Types.ObjectId;
  campusId?: Types.ObjectId;
  userId: Types.ObjectId;
  securityId: string;
  fullName: string;
  email: string;
  mobileNumber: string;
  campus: string;
  shift: 'Morning' | 'Afternoon' | 'Night' | 'Rotational' | string;
  assignedLocation: string;
  createdAt: Date;
  updatedAt: Date;
}

const securitySchema = new Schema<ISecurity>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    campusId: { type: Schema.Types.ObjectId, ref: 'Campus' },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    securityId: { type: String, required: true, trim: true },
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    mobileNumber: { type: String, required: true, trim: true },
    campus: { type: String, required: true, trim: true },
    shift: { type: String, required: true, trim: true, default: 'Morning' },
    assignedLocation: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);

securitySchema.index({ institutionId: 1, securityId: 1 }, { unique: true });

export const Security = mongoose.model<ISecurity>('Security', securitySchema);
