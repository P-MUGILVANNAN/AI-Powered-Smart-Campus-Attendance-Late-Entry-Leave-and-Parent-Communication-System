import mongoose, { Document, Schema, Types } from 'mongoose';

export interface INotificationDelivery extends Document {
  institutionId?: Types.ObjectId;
  notificationId?: Types.ObjectId;
  recipientUserId: Types.ObjectId;
  recipientAddress: string;
  channel: 'in_app' | 'email' | 'sms' | 'whatsapp';
  subject?: string;
  body: string;
  status: 'PENDING' | 'QUEUED' | 'SENT' | 'DELIVERED' | 'FAILED' | 'OUTBOX_DEV';
  providerResponse?: string;
  errorMessage?: string;
  retryCount: number;
  deduplicationKey?: string;
  sentAt?: Date;
  deliveredAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const notificationDeliverySchema = new Schema<INotificationDelivery>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', index: true },
    notificationId: { type: Schema.Types.ObjectId, ref: 'Notification' },
    recipientUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    recipientAddress: { type: String, required: true },
    channel: {
      type: String,
      enum: ['in_app', 'email', 'sms', 'whatsapp'],
      required: true,
      index: true,
    },
    subject: { type: String },
    body: { type: String, required: true },
    status: {
      type: String,
      enum: ['PENDING', 'QUEUED', 'SENT', 'DELIVERED', 'FAILED', 'OUTBOX_DEV'],
      default: 'PENDING',
      index: true,
    },
    providerResponse: { type: String },
    errorMessage: { type: String },
    retryCount: { type: Number, default: 0 },
    deduplicationKey: { type: String, sparse: true, unique: true },
    sentAt: { type: Date },
    deliveredAt: { type: Date },
  },
  { timestamps: true }
);

export const NotificationDelivery = mongoose.model<INotificationDelivery>(
  'NotificationDelivery',
  notificationDeliverySchema
);
