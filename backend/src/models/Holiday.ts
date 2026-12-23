import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IHoliday extends Document {
  institutionId: Types.ObjectId;
  campusId?: Types.ObjectId;
  name: string;
  date: Date;
  endDate?: Date;
  holidayType: 'PUBLIC' | 'INSTITUTIONAL' | 'EXAM_PREP' | 'WEEKEND';
  description?: string;
  affectsAttendance: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const holidaySchema = new Schema<IHoliday>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    campusId: { type: Schema.Types.ObjectId, ref: 'Campus' },
    name: { type: String, required: true, trim: true },
    date: { type: Date, required: true, index: true },
    endDate: { type: Date },
    holidayType: {
      type: String,
      enum: ['PUBLIC', 'INSTITUTIONAL', 'EXAM_PREP', 'WEEKEND'],
      default: 'PUBLIC',
    },
    description: { type: String, trim: true },
    affectsAttendance: { type: Boolean, default: true },
  },
  { timestamps: true }
);

holidaySchema.index({ institutionId: 1, date: 1, name: 1 }, { unique: true });

export const Holiday = mongoose.model<IHoliday>('Holiday', holidaySchema);
