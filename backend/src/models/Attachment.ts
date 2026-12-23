import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IAttachment extends Document {
  institutionId?: Types.ObjectId;
  uploadedByUserId: Types.ObjectId;
  originalName: string;
  storedName: string;
  mimeType: string;
  sizeBytes: number;
  storagePath: string;
  resourceType: 'LEAVE_DOC' | 'GATE_PASS_DOC' | 'MESSAGE_ATTACHMENT' | 'PROFILE_PHOTO' | 'IMPORT_FILE';
  isPrivate: boolean;
  createdAt: Date;
}

const attachmentSchema = new Schema<IAttachment>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', index: true },
    uploadedByUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    originalName: { type: String, required: true },
    storedName: { type: String, required: true, unique: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    storagePath: { type: String, required: true },
    resourceType: {
      type: String,
      enum: ['LEAVE_DOC', 'GATE_PASS_DOC', 'MESSAGE_ATTACHMENT', 'PROFILE_PHOTO', 'IMPORT_FILE'],
      required: true,
    },
    isPrivate: { type: Boolean, default: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const Attachment = mongoose.model<IAttachment>('Attachment', attachmentSchema);
