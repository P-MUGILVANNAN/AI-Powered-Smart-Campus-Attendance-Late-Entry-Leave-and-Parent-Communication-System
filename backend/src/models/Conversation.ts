import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IConversation extends Document {
  institutionId: Types.ObjectId;
  participantUserIds: Types.ObjectId[];
  studentId?: Types.ObjectId;
  subject?: string;
  lastMessageText?: string;
  lastMessageAt?: Date;
  createdByUserId: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const conversationSchema = new Schema<IConversation>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    participantUserIds: [{ type: Schema.Types.ObjectId, ref: 'User', required: true, index: true }],
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', index: true },
    subject: { type: String, trim: true },
    lastMessageText: { type: String },
    lastMessageAt: { type: Date, index: true },
    createdByUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

export const Conversation = mongoose.model<IConversation>('Conversation', conversationSchema);
