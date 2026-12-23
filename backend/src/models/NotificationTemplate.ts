import mongoose, { Document, Schema, Types } from 'mongoose';

export interface INotificationTemplate extends Document {
  institutionId?: Types.ObjectId;
  key: string;
  name: string;
  category: string;
  subjectTemplate: string;
  bodyTemplate: string;
  channels: ('in_app' | 'email' | 'sms' | 'whatsapp')[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const notificationTemplateSchema = new Schema<INotificationTemplate>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', index: true },
    key: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true },
    subjectTemplate: { type: String, required: true },
    bodyTemplate: { type: String, required: true },
    channels: [{ type: String, enum: ['in_app', 'email', 'sms', 'whatsapp'] }],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

notificationTemplateSchema.index({ institutionId: 1, key: 1 }, { unique: true });

export const NotificationTemplate = mongoose.model<INotificationTemplate>(
  'NotificationTemplate',
  notificationTemplateSchema
);
