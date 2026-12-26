import mongoose, { Document, Schema, Types } from 'mongoose';

export type TimetableApprovalStatus =
  | 'DRAFT'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'CORRECTION_REQUIRED';

export interface ITimetableApprovalHistoryEntry {
  action: string;
  actorUserId: Types.ObjectId;
  actorName?: string;
  role?: string;
  remarks?: string;
  timestamp: Date;
}

export interface ITimetable extends Document {
  institutionId: Types.ObjectId;
  departmentId: Types.ObjectId;
  academicYearId: Types.ObjectId;
  semesterId: Types.ObjectId;
  sectionId: Types.ObjectId;
  dayOfWeek: 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT';
  periodId: Types.ObjectId;
  periodNumber: number;
  startTime: string;
  endTime: string;
  subjectId: Types.ObjectId;
  facultyId: Types.ObjectId;
  classroomId?: Types.ObjectId;
  classAdvisorId?: Types.ObjectId;
  submittedByUserId?: Types.ObjectId;
  submittedAt?: Date;
  hodId?: Types.ObjectId;
  approvedAt?: Date;
  rejectionReason?: string;
  approvalStatus: TimetableApprovalStatus;
  approvalHistory: ITimetableApprovalHistoryEntry[];
  status: 'active' | 'inactive';
  createdAt: Date;
  updatedAt: Date;
}

const timetableSchema = new Schema<ITimetable>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true },
    academicYearId: { type: Schema.Types.ObjectId, ref: 'AcademicYear', required: true },
    semesterId: { type: Schema.Types.ObjectId, ref: 'Semester', required: true },
    sectionId: { type: Schema.Types.ObjectId, ref: 'Section', required: true, index: true },
    dayOfWeek: {
      type: String,
      required: true,
      enum: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'],
      index: true,
    },
    periodId: { type: Schema.Types.ObjectId, ref: 'Period', required: true },
    periodNumber: { type: Number, required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    subjectId: { type: Schema.Types.ObjectId, ref: 'Subject', required: true },
    facultyId: { type: Schema.Types.ObjectId, ref: 'Faculty', required: true, index: true },
    classroomId: { type: Schema.Types.ObjectId, ref: 'Classroom' },
    classAdvisorId: { type: Schema.Types.ObjectId, ref: 'Faculty' },
    submittedByUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    submittedAt: { type: Date },
    hodId: { type: Schema.Types.ObjectId, ref: 'User' },
    approvedAt: { type: Date },
    rejectionReason: { type: String, trim: true },
    approvalStatus: {
      type: String,
      enum: ['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'CORRECTION_REQUIRED'],
      default: 'APPROVED',
      index: true,
    },
    approvalHistory: [
      {
        action: { type: String, required: true },
        actorUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        actorName: { type: String },
        role: { type: String },
        remarks: { type: String },
        timestamp: { type: Date, default: Date.now },
      },
    ],
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  },
  { timestamps: true }
);

timetableSchema.index(
  { institutionId: 1, semesterId: 1, sectionId: 1, dayOfWeek: 1, periodNumber: 1 },
  { unique: true }
);

export const Timetable = mongoose.model<ITimetable>('Timetable', timetableSchema);
