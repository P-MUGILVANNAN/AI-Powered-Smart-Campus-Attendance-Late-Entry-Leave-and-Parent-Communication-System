import mongoose, { Document, Schema } from 'mongoose';

export interface IModelVersion extends Document {
  modelKey: string;
  modelName: string;
  algorithm: string;
  version: string;
  metrics: Record<string, unknown>;
  trainedAt: Date;
  isSyntheticData: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const modelVersionSchema = new Schema<IModelVersion>(
  {
    modelKey: { type: String, required: true, index: true },
    modelName: { type: String, required: true },
    algorithm: { type: String, required: true },
    version: { type: String, required: true },
    metrics: { type: Schema.Types.Mixed, default: {} },
    trainedAt: { type: Date, required: true },
    isSyntheticData: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

modelVersionSchema.index({ modelKey: 1, version: 1 }, { unique: true });

export const ModelVersion = mongoose.model<IModelVersion>('ModelVersion', modelVersionSchema);
