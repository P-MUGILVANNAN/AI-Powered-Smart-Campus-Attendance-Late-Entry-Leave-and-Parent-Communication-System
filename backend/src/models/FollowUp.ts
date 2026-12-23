import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IFollowUp extends Document {
  institutionId: Types.ObjectId;
  counsellingRecordId: Types.ObjectId;
  recordedByUserId: Types.ObjectId;
  notes: string;
  outcome?: string;
  nextFollowUpDate?: Date;
  parentContacted: boolean;
  createdAt: Date;
}

const followUpSchema = new Schema<IFollowUp>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    counsellingRecordId: {
      type: Schema.Types.ObjectId,
      ref: 'CounsellingRecord',
      required: true,
      index: true,
    },
    recordedByUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    notes: { type: String, required: true },
    outcome: { type: String },
    nextFollowUpDate: { type: Date },
    parentContacted: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const FollowUp = mongoose.model<IFollowUp>('FollowUp', followUpSchema);
