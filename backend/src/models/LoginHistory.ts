import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ILoginHistory extends Document {
  userId?: Types.ObjectId;
  institutionId?: Types.ObjectId;
  emailOrId: string;
  status: 'success' | 'failed' | 'locked';
  failureReason?: string;
  ipAddress?: string;
  userAgent?: string;
  createdAt: Date;
}

const loginHistorySchema = new Schema<ILoginHistory>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', index: true },
    emailOrId: { type: String, required: true, trim: true },
    status: { type: String, enum: ['success', 'failed', 'locked'], required: true, index: true },
    failureReason: { type: String },
    ipAddress: { type: String },
    userAgent: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const LoginHistory = mongoose.model<ILoginHistory>('LoginHistory', loginHistorySchema);
