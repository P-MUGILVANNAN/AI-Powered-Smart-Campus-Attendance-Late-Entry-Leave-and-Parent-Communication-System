import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IAIRecommendation extends Document {
  institutionId: Types.ObjectId;
  studentId: Types.ObjectId;
  problem: string;
  supportingStats: Record<string, unknown>;
  recommendedAction: string;
  expectedImprovement: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  isDismissed: boolean;
  generatedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const aiRecommendationSchema = new Schema<IAIRecommendation>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    problem: { type: String, required: true },
    supportingStats: { type: Schema.Types.Mixed, default: {} },
    recommendedAction: { type: String, required: true },
    expectedImprovement: { type: String, required: true },
    priority: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
      default: 'MEDIUM',
      index: true,
    },
    isDismissed: { type: Boolean, default: false },
    generatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const AIRecommendation = mongoose.model<IAIRecommendation>(
  'AIRecommendation',
  aiRecommendationSchema
);
