import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IClassroom extends Document {
  institutionId: Types.ObjectId;
  campusId?: Types.ObjectId;
  name: string;
  code: string;
  building?: string;
  floor?: string;
  capacity: number;
  roomType: 'LECTURE_HALL' | 'LAB' | 'SEMINAR_HALL' | 'AUDITORIUM';
  status: 'active' | 'maintenance' | 'inactive';
  createdAt: Date;
  updatedAt: Date;
}

const classroomSchema = new Schema<IClassroom>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    campusId: { type: Schema.Types.ObjectId, ref: 'Campus' },
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, uppercase: true, trim: true },
    building: { type: String, trim: true },
    floor: { type: String, trim: true },
    capacity: { type: Number, default: 60 },
    roomType: {
      type: String,
      enum: ['LECTURE_HALL', 'LAB', 'SEMINAR_HALL', 'AUDITORIUM'],
      default: 'LECTURE_HALL',
    },
    status: { type: String, enum: ['active', 'maintenance', 'inactive'], default: 'active' },
  },
  { timestamps: true }
);

classroomSchema.index({ institutionId: 1, code: 1 }, { unique: true });

export const Classroom = mongoose.model<IClassroom>('Classroom', classroomSchema);
