import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IAnnouncement extends Document {
  institutionId: Types.ObjectId;
  departmentId?: Types.ObjectId;
  sectionId?: Types.ObjectId;
  title: string;
  content: string;
  audienceRoles: string[];
  priority: 'NORMAL' | 'IMPORTANT' | 'URGENT';
  requiresAcknowledgement: boolean;
  acknowledgedByUserIds: Types.ObjectId[];
  publishedByUserId: Types.ObjectId;
  expiresAt?: Date;
  status: 'published' | 'draft' | 'archived';
  createdAt: Date;
  updatedAt: Date;
}

const announcementSchema = new Schema<IAnnouncement>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', index: true },
    sectionId: { type: Schema.Types.ObjectId, ref: 'Section', index: true },
    title: { type: String, required: true, trim: true },
    content: { type: String, required: true },
    audienceRoles: [{ type: String }],
    priority: { type: String, enum: ['NORMAL', 'IMPORTANT', 'URGENT'], default: 'NORMAL' },
    requiresAcknowledgement: { type: Boolean, default: false },
    acknowledgedByUserIds: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    publishedByUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    expiresAt: { type: Date },
    status: { type: String, enum: ['published', 'draft', 'archived'], default: 'published' },
  },
  { timestamps: true }
);

export const Announcement = mongoose.model<IAnnouncement>('Announcement', announcementSchema);
