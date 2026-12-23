import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IPeriod extends Document {
  institutionId: Types.ObjectId;
  periodNumber: number;
  name: string;
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  isBreak: boolean;
  status: 'active' | 'inactive';
  createdAt: Date;
  updatedAt: Date;
}

const periodSchema = new Schema<IPeriod>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    periodNumber: { type: Number, required: true },
    name: { type: String, required: true, trim: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    isBreak: { type: Boolean, default: false },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  },
  { timestamps: true }
);

periodSchema.index({ institutionId: 1, periodNumber: 1 }, { unique: true });

export const Period = mongoose.model<IPeriod>('Period', periodSchema);
