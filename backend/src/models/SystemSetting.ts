import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ISystemSetting extends Document {
  institutionId?: Types.ObjectId;
  scope: 'global' | 'institution';
  category:
    | 'general'
    | 'attendance'
    | 'late_entry'
    | 'leave'
    | 'notification'
    | 'ai'
    | 'security';
  settings: Record<string, unknown>;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const systemSettingSchema = new Schema<ISystemSetting>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', index: true },
    scope: { type: String, enum: ['global', 'institution'], default: 'institution' },
    category: {
      type: String,
      required: true,
      enum: ['general', 'attendance', 'late_entry', 'leave', 'notification', 'ai', 'security'],
    },
    settings: { type: Schema.Types.Mixed, default: {} },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

systemSettingSchema.index({ institutionId: 1, scope: 1, category: 1 }, { unique: true });

export const SystemSetting = mongoose.model<ISystemSetting>('SystemSetting', systemSettingSchema);
