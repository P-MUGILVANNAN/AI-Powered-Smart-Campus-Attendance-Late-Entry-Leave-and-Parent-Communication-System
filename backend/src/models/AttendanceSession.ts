import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IAttendanceVerificationHistoryEntry {
  action: string;
  actorUserId: Types.ObjectId;
  actorName?: string;
  role?: string;
  remarks?: string;
  timestamp: Date;
}

export interface IAttendanceSession extends Document {
  institutionId: Types.ObjectId;
  departmentId: Types.ObjectId;
  academicYearId: Types.ObjectId;
  semesterId: Types.ObjectId;
  sectionId: Types.ObjectId;
  subjectId: Types.ObjectId;
  facultyId: Types.ObjectId;
  timetableId?: Types.ObjectId;
  date: Date;
  dateString: string; // YYYY-MM-DD in institution timezone
  periodNumber: number;
  method: 'MANUAL' | 'QR' | 'STUDENT_ID';
  status:
    | 'DRAFT'
    | 'ACTIVE'
    | 'SUBMITTED'
    | 'CORRECTION_REQUIRED'
    | 'FINALIZED'
    | 'REJECTED'
    | 'CANCELLED';
  isSpecialSession: boolean;
  topicCovered?: string;
  startedAt: Date;
  submittedAt?: Date;
  submittedBy?: Types.ObjectId;
  hodId?: Types.ObjectId;
  verifiedAt?: Date;
  finalizedAt?: Date;
  finalizedBy?: Types.ObjectId;
  rejectionReason?: string;
  verificationHistory: IAttendanceVerificationHistoryEntry[];
  totalEligible: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  leaveCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const attendanceSessionSchema = new Schema<IAttendanceSession>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true, index: true },
    academicYearId: { type: Schema.Types.ObjectId, ref: 'AcademicYear', required: true },
    semesterId: { type: Schema.Types.ObjectId, ref: 'Semester', required: true, index: true },
    sectionId: { type: Schema.Types.ObjectId, ref: 'Section', required: true, index: true },
    subjectId: { type: Schema.Types.ObjectId, ref: 'Subject', required: true, index: true },
    facultyId: { type: Schema.Types.ObjectId, ref: 'Faculty', required: true, index: true },
    timetableId: { type: Schema.Types.ObjectId, ref: 'Timetable' },
    date: { type: Date, required: true, index: true },
    dateString: { type: String, required: true, index: true },
    periodNumber: { type: Number, required: true },
    method: { type: String, enum: ['MANUAL', 'QR', 'STUDENT_ID'], default: 'MANUAL' },
    status: {
      type: String,
      enum: ['DRAFT', 'ACTIVE', 'SUBMITTED', 'CORRECTION_REQUIRED', 'FINALIZED', 'REJECTED', 'CANCELLED'],
      default: 'DRAFT',
      index: true,
    },
    isSpecialSession: { type: Boolean, default: false },
    topicCovered: { type: String },
    startedAt: { type: Date, default: Date.now },
    submittedAt: { type: Date },
    submittedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    hodId: { type: Schema.Types.ObjectId, ref: 'User' },
    verifiedAt: { type: Date },
    finalizedAt: { type: Date },
    finalizedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    rejectionReason: { type: String, trim: true },
    verificationHistory: [
      {
        action: { type: String, required: true },
        actorUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        actorName: { type: String },
        role: { type: String },
        remarks: { type: String },
        timestamp: { type: Date, default: Date.now },
      },
    ],
    totalEligible: { type: Number, default: 0 },
    presentCount: { type: Number, default: 0 },
    absentCount: { type: Number, default: 0 },
    lateCount: { type: Number, default: 0 },
    leaveCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

attendanceSessionSchema.index(
  { institutionId: 1, sectionId: 1, subjectId: 1, dateString: 1, periodNumber: 1 },
  { unique: true }
);

export const AttendanceSession = mongoose.model<IAttendanceSession>(
  'AttendanceSession',
  attendanceSessionSchema
);
