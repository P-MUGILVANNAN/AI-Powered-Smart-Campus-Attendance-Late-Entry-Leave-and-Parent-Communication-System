import mongoose, { Document, Schema } from 'mongoose';

export interface IInstitution extends Document {
  name: string;
  code: string;
  logoUrl?: string;
  address: string;
  city: string;
  state: string;
  country: string;
  pincode?: string;
  email: string;
  phone: string;
  website?: string;
  timezone: string;
  dateFormat: string;
  status: 'active' | 'inactive';
  createdAt: Date;
  updatedAt: Date;
}

const institutionSchema = new Schema<IInstitution>(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    logoUrl: { type: String },
    address: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    country: { type: String, default: 'India', trim: true },
    pincode: { type: String, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    website: { type: String, trim: true },
    timezone: { type: String, default: 'Asia/Kolkata' },
    dateFormat: { type: String, default: 'dd/MM/yyyy' },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  },
  { timestamps: true }
);

export const Institution = mongoose.model<IInstitution>('Institution', institutionSchema);
