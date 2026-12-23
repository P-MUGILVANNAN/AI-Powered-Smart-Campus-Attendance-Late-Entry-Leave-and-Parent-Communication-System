import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IMessage extends Document {
  institutionId: Types.ObjectId;
  conversationId: Types.ObjectId;
  senderUserId: Types.ObjectId;
  content: string;
  attachmentIds: Types.ObjectId[];
  readByUserIds: Types.ObjectId[];
  requiresAcknowledgement: boolean;
  acknowledgedByUserIds: Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

const messageSchema = new Schema<IMessage>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
      index: true,
    },
    senderUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    content: { type: String, required: true },
    attachmentIds: [{ type: Schema.Types.ObjectId, ref: 'Attachment' }],
    readByUserIds: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    requiresAcknowledgement: { type: Boolean, default: false },
    acknowledgedByUserIds: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true }
);

export const Message = mongoose.model<IMessage>('Message', messageSchema);
