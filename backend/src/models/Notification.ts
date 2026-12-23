import mongoose, { Document, Schema, Types } from 'mongoose';

export type NotificationCategory =
  | 'ABSENCE'
  | 'LATE_ENTRY'
  | 'EARLY_EXIT'
  | 'CAMPUS_RETURN'
  | 'LEAVE'
  | 'ATTENDANCE_SHORTAGE'
  | 'ANNOUNCEMENT'
  | 'MEETING'
  | 'CORRECTION'
  | 'SYSTEM';

export interface INotification extends Document {
  institutionId?: Types.ObjectId;
  recipientUserId: Types.ObjectId;
  studentId?: Types.ObjectId;
  category: NotificationCategory;
  title: string;
  message: string;
  actionUrl?: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  requiresAcknowledgement: boolean;
  isRead: boolean;
  readAt?: Date;
  isAcknowledged: boolean;
  acknowledgedAt?: Date;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', index: true },
    recipientUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', index: true },
    category: {
      type: String,
      required: true,
      enum: [
        'ABSENCE',
        'LATE_ENTRY',
        'EARLY_EXIT',
        'CAMPUS_RETURN',
        'LEAVE',
        'ATTENDANCE_SHORTAGE',
        'ANNOUNCEMENT',
        'MEETING',
        'CORRECTION',
        'SYSTEM',
      ],
      index: true,
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true },
    actionUrl: { type: String },
    priority: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'], default: 'MEDIUM' },
    requiresAcknowledgement: { type: Boolean, default: false },
    isRead: { type: Boolean, default: false, index: true },
    readAt: { type: Date },
    isAcknowledged: { type: Boolean, default: false },
    acknowledgedAt: { type: Date },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);

notificationSchema.index({ recipientUserId: 1, isRead: 1, createdAt: -1 });

export const Notification = mongoose.model<INotification>('Notification', notificationSchema);
