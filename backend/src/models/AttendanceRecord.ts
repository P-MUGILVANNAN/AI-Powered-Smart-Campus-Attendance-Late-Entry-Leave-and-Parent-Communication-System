import mongoose, { Document, Schema, Types } from 'mongoose';

export type AttendanceStatusType =
  | 'PRESENT'
  | 'ABSENT'
  | 'LATE'
  | 'APPROVED_LEAVE'
  | 'ON_DUTY'
  | 'MEDICAL_LEAVE'
  | 'EXCUSED';

export interface IAttendanceRecord extends Document {
  institutionId: Types.ObjectId;
  sessionId: Types.ObjectId;
  studentId: Types.ObjectId;
  departmentId: Types.ObjectId;
  semesterId: Types.ObjectId;
  sectionId: Types.ObjectId;
  subjectId: Types.ObjectId;
  facultyId: Types.ObjectId;
  date: Date;
  dateString: string;
  periodNumber: number;
  status: AttendanceStatusType;
  markedByMethod: 'MANUAL' | 'QR' | 'STUDENT_ID' | 'LEAVE_SYNC' | 'CORRECTION';
  markedAt: Date;
  remarks?: string;
  isFlaggedSuspicious: boolean;
  suspiciousReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const attendanceRecordSchema = new Schema<IAttendanceRecord>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    sessionId: { type: Schema.Types.ObjectId, ref: 'AttendanceSession', required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true },
    semesterId: { type: Schema.Types.ObjectId, ref: 'Semester', required: true },
    sectionId: { type: Schema.Types.ObjectId, ref: 'Section', required: true },
    subjectId: { type: Schema.Types.ObjectId, ref: 'Subject', required: true, index: true },
    facultyId: { type: Schema.Types.ObjectId, ref: 'Faculty', required: true },
    date: { type: Date, required: true, index: true },
    dateString: { type: String, required: true, index: true },
    periodNumber: { type: Number, required: true },
    status: {
      type: String,
      required: true,
      enum: [
        'PRESENT',
        'ABSENT',
        'LATE',
        'APPROVED_LEAVE',
        'ON_DUTY',
        'MEDICAL_LEAVE',
        'EXCUSED',
      ],
      index: true,
    },
    markedByMethod: {
      type: String,
      enum: ['MANUAL', 'QR', 'STUDENT_ID', 'LEAVE_SYNC', 'CORRECTION'],
      default: 'MANUAL',
    },
    markedAt: { type: Date, default: Date.now },
    remarks: { type: String },
    isFlaggedSuspicious: { type: Boolean, default: false },
    suspiciousReason: { type: String },
  },
  { timestamps: true }
);

attendanceRecordSchema.index({ sessionId: 1, studentId: 1 }, { unique: true });
attendanceRecordSchema.index({ institutionId: 1, studentId: 1, subjectId: 1, date: -1 });

export const AttendanceRecord = mongoose.model<IAttendanceRecord>(
  'AttendanceRecord',
  attendanceRecordSchema
);
