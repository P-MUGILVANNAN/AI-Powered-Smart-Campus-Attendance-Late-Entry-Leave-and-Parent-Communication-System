import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IBatch extends Document {
  institutionId: Types.ObjectId;
  programmeId: Types.ObjectId;
  name: string;
  startYear: number;
  endYear: number;
  status: 'active' | 'graduated' | 'inactive';
  createdAt: Date;
  updatedAt: Date;
}

const batchSchema = new Schema<IBatch>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    programmeId: { type: Schema.Types.ObjectId, ref: 'Programme', required: true, index: true },
    name: { type: String, required: true, trim: true },
    startYear: { type: Number, required: true },
    endYear: { type: Number, required: true },
    status: { type: String, enum: ['active', 'graduated', 'inactive'], default: 'active' },
  },
  { timestamps: true }
);

batchSchema.index({ institutionId: 1, programmeId: 1, name: 1 }, { unique: true });

export const Batch = mongoose.model<IBatch>('Batch', batchSchema);
