import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ICampus extends Document {
  institutionId: Types.ObjectId;
  name: string;
  code: string;
  address: string;
  city: string;
  contactEmail?: string;
  contactPhone?: string;
  isMainCampus: boolean;
  status: 'active' | 'inactive';
  createdAt: Date;
  updatedAt: Date;
}

const campusSchema = new Schema<ICampus>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, uppercase: true, trim: true },
    address: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    contactEmail: { type: String, lowercase: true, trim: true },
    contactPhone: { type: String, trim: true },
    isMainCampus: { type: Boolean, default: false },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  },
  { timestamps: true }
);

campusSchema.index({ institutionId: 1, code: 1 }, { unique: true });

export const Campus = mongoose.model<ICampus>('Campus', campusSchema);
