import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ITimetableException extends Document {
  institutionId: Types.ObjectId;
  timetableId?: Types.ObjectId;
  sectionId: Types.ObjectId;
  date: Date;
  periodNumber: number;
  exceptionType: 'CANCELLED' | 'SUBSTITUTE' | 'RESCHEDULED' | 'SPECIAL_CLASS';
  substituteFacultyId?: Types.ObjectId;
  subjectId?: Types.ObjectId;
  classroomId?: Types.ObjectId;
  reason?: string;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const timetableExceptionSchema = new Schema<ITimetableException>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    timetableId: { type: Schema.Types.ObjectId, ref: 'Timetable' },
    sectionId: { type: Schema.Types.ObjectId, ref: 'Section', required: true, index: true },
    date: { type: Date, required: true, index: true },
    periodNumber: { type: Number, required: true },
    exceptionType: {
      type: String,
      required: true,
      enum: ['CANCELLED', 'SUBSTITUTE', 'RESCHEDULED', 'SPECIAL_CLASS'],
    },
    substituteFacultyId: { type: Schema.Types.ObjectId, ref: 'Faculty' },
    subjectId: { type: Schema.Types.ObjectId, ref: 'Subject' },
    classroomId: { type: Schema.Types.ObjectId, ref: 'Classroom' },
    reason: { type: String },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

export const TimetableException = mongoose.model<ITimetableException>(
  'TimetableException',
  timetableExceptionSchema
);
