import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IParent extends Document {
  institutionId: Types.ObjectId;
  userId: Types.ObjectId;
  fullName: string;
  email: string;
  mobileNumber: string;
  alternatePhone?: string;
  occupation?: string;
  address?: string;
  preferredChannel: 'in_app' | 'email' | 'sms' | 'whatsapp';
  status: 'active' | 'inactive';
  createdAt: Date;
  updatedAt: Date;
}

const parentSchema = new Schema<IParent>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    mobileNumber: { type: String, required: true, trim: true },
    alternatePhone: { type: String, trim: true },
    occupation: { type: String, trim: true },
    address: { type: String, trim: true },
    preferredChannel: {
      type: String,
      enum: ['in_app', 'email', 'sms', 'whatsapp'],
      default: 'in_app',
    },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  },
  { timestamps: true }
);

export const Parent = mongoose.model<IParent>('Parent', parentSchema);
