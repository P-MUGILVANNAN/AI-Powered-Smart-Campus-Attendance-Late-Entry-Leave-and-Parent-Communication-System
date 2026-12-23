import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import {
  AcademicYear,
  Announcement,
  AttendanceCorrection,
  AttendancePolicy,
  AttendanceRecord,
  AttendanceSession,
  AuditLog,
  Batch,
  Campus,
  ClassAdvisorAssignment,
  Classroom,
  ContactEnquiry,
  Conversation,
  CounsellingRecord,
  Department,
  EarlyExit,
  Faculty,
  FacultyAssignment,
  GateEntry,
  GatePass,
  Holiday,
  Institution,
  LateEntry,
  LateEntryPolicy,
  LeaveApplication,
  LeavePolicy,
  LeaveType,
  Message,
  Notification,
  NotificationDelivery,
  Parent,
  ParentStudentLink,
  Period,
  Programme,
  Role,
  RoleName,
  Section,
  Semester,
  Student,
  StudentEnrollment,
  Subject,
  Timetable,
  User,
} from '../models';
import { env } from '../config/env';

const DEPARTMENTS_DATA = [
  { name: 'Computer Science and Engineering', code: 'CSE' },
  { name: 'Information Technology', code: 'IT' },
  { name: 'Artificial Intelligence and Data Science', code: 'AIDS' },
  { name: 'Electronics and Communication Engineering', code: 'ECE' },
  { name: 'Electrical and Electronics Engineering', code: 'EEE' },
  { name: 'Mechanical Engineering', code: 'MECH' },
];

const ROLES_DATA: { name: RoleName; displayName: string; description: string }[] = [
  { name: 'SUPER_ADMIN', displayName: 'Super Administrator', description: 'Global system administrator' },
  { name: 'COLLEGE_ADMIN', displayName: 'College Administrator', description: 'Institution administrator' },
  { name: 'HOD', displayName: 'Head of Department', description: 'Department head' },
  { name: 'FACULTY', displayName: 'Faculty', description: 'Teaching faculty member' },
  { name: 'CLASS_ADVISOR', displayName: 'Class Advisor', description: 'Class mentor and leave reviewer' },
  { name: 'SECURITY', displayName: 'Campus Security', description: 'Gate entry and pass verifier' },
  { name: 'STUDENT', displayName: 'Student', description: 'Enrolled student' },
  { name: 'PARENT', displayName: 'Parent / Guardian', description: 'Linked student parent' },
];

export interface SeedSummary {
  institutions: number;
  departments: number;
  faculty: number;
  students: number;
  parents: number;
  attendanceSessions: number;
  attendanceRecords: number;
  lateEntries: number;
  leaves: number;
  gatePasses: number;
  earlyExits: number;
  counselling: number;
  notifications: number;
  conversations: number;
  enquiries: number;
  corrections: number;
}

export async function seedDatabase(options: {
  dryRun?: boolean;
  demoOnly?: boolean;
  studentCount?: number;
} = {}): Promise<SeedSummary> {
  const { dryRun = false, demoOnly = false, studentCount = demoOnly ? 30 : 600 } = options;

  if (dryRun) {
    return {
      institutions: 1,
      departments: 6,
      faculty: 36,
      students: studentCount,
      parents: studentCount,
      attendanceSessions: 12 * 105,
      attendanceRecords: studentCount * 105,
      lateEntries: 320,
      leaves: 220,
      gatePasses: 120,
      earlyExits: 80,
      counselling: 110,
      notifications: 550,
      conversations: 110,
      enquiries: 55,
      corrections: 55,
    };
  }

  const passwordHash = await bcrypt.hash(env.DEMO_PASSWORD, 10);

  // 1. Roles
  for (const r of ROLES_DATA) {
    await Role.findOneAndUpdate({ name: r.name }, { $set: r }, { upsert: true });
  }

  // 2. Institution & Campus
  const institution = await Institution.findOneAndUpdate(
    { code: 'SVCE' },
    {
      $set: {
        name: 'Smart Valley College of Engineering',
        code: 'SVCE',
        address: 'OMR Knowledge Corridor, Navallur',
        city: 'Chennai',
        state: 'Tamil Nadu',
        country: 'India',
        pincode: '600130',
        email: 'info@svce.campussync.example',
        phone: '+91-44-27450000',
        timezone: 'Asia/Kolkata',
        dateFormat: 'dd/MM/yyyy',
        status: 'active',
      },
    },
    { upsert: true, new: true }
  );

  const campus = await Campus.findOneAndUpdate(
    { institutionId: institution._id, code: 'MAIN' },
    {
      $set: {
        institutionId: institution._id,
        name: 'Main Campus',
        code: 'MAIN',
        address: 'OMR Knowledge Corridor, Chennai',
        city: 'Chennai',
        isMainCampus: true,
      },
    },
    { upsert: true, new: true }
  );

  await AttendancePolicy.findOneAndUpdate(
    { institutionId: institution._id },
    { $set: { institutionId: institution._id, minimumAttendancePercentage: 75 } },
    { upsert: true }
  );
  await LateEntryPolicy.findOneAndUpdate(
    { institutionId: institution._id },
    { $set: { institutionId: institution._id, collegeStartTime: '09:00', gracePeriodMinutes: 10, timezone: 'Asia/Kolkata' } },
    { upsert: true }
  );
  await LeavePolicy.findOneAndUpdate(
    { institutionId: institution._id },
    { $set: { institutionId: institution._id, hodEscalationDaysThreshold: 2, requireParentConfirmation: true } },
    { upsert: true }
  );

  const leaveTypeDefs = [
    { name: 'Casual Leave', code: 'CL', requiresDocument: false, countsAsAttended: false },
    { name: 'Medical Leave', code: 'ML', requiresDocument: true, countsAsAttended: true },
    { name: 'On Duty', code: 'OD', requiresDocument: true, countsAsAttended: true },
    { name: 'Emergency Leave', code: 'EL', requiresDocument: false, countsAsAttended: false },
  ];
  const leaveTypes = [];
  for (const lt of leaveTypeDefs) {
    leaveTypes.push(
      await LeaveType.findOneAndUpdate(
        { institutionId: institution._id, code: lt.code },
        { $set: { ...lt, institutionId: institution._id } },
        { upsert: true, new: true }
      )
    );
  }

  // 3. Admins & Security
  await User.findOneAndUpdate(
    { email: 'superadmin@campussync.example' },
    {
      $setOnInsert: {
        email: 'superadmin@campussync.example',
        institutionalId: 'SA001',
        passwordHash,
        fullName: 'Dr. Arvind Krishnan (Super Admin)',
        role: 'SUPER_ADMIN',
        status: 'active',
      },
    },
    { upsert: true }
  );

  const adminUser = await User.findOneAndUpdate(
    { email: 'admin@campussync.example' },
    {
      $setOnInsert: {
        institutionId: institution._id,
        campusId: campus._id,
        email: 'admin@campussync.example',
        institutionalId: 'CA001',
        passwordHash,
        fullName: 'Meenakshi Sundaram (College Admin)',
        role: 'COLLEGE_ADMIN',
        status: 'active',
      },
    },
    { upsert: true, new: true }
  );

  const securityUsers = [];
  for (let i = 1; i <= 4; i++) {
    const email = i === 1 ? 'security@campussync.example' : `security${i}@campussync.example`;
    securityUsers.push(
      await User.findOneAndUpdate(
        { email },
        {
          $setOnInsert: {
            institutionId: institution._id,
            campusId: campus._id,
            email,
            institutionalId: `SEC00${i}`,
            passwordHash,
            fullName: `Security Officer ${i}`,
            role: 'SECURITY',
            status: 'active',
          },
        },
        { upsert: true, new: true }
      )
    );
  }

  // 4. Academic Years, Semesters, Periods, Holidays
  const acadYear = await AcademicYear.findOneAndUpdate(
    { institutionId: institution._id, name: '2026-2027' },
    {
      $set: {
        institutionId: institution._id,
        name: '2026-2027',
        startDate: new Date('2026-07-01'),
        endDate: new Date('2027-05-31'),
        isCurrent: true,
        status: 'active',
      },
    },
    { upsert: true, new: true }
  );

  const semesters = [];
  for (let s = 1; s <= 8; s++) {
    semesters.push(
      await Semester.findOneAndUpdate(
        { institutionId: institution._id, academicYearId: acadYear._id, number: s },
        {
          $set: {
            institutionId: institution._id,
            academicYearId: acadYear._id,
            name: `Semester ${s}`,
            number: s,
            startDate: new Date('2026-07-01'),
            endDate: new Date('2026-12-31'),
            isCurrent: s === 5,
            status: 'active',
          },
        },
        { upsert: true, new: true }
      )
    );
  }
  const currentSem = semesters[4];

  const periodTimes = [
    ['09:00', '09:50'],
    ['09:50', '10:40'],
    ['10:55', '11:45'],
    ['11:45', '12:35'],
    ['13:30', '14:20'],
    ['14:20', '15:10'],
  ];
  const periods = [];
  for (let p = 0; p < periodTimes.length; p++) {
    periods.push(
      await Period.findOneAndUpdate(
        { institutionId: institution._id, periodNumber: p + 1 },
        {
          $set: {
            institutionId: institution._id,
            periodNumber: p + 1,
            name: `Period ${p + 1}`,
            startTime: periodTimes[p][0],
            endTime: periodTimes[p][1],
            isBreak: false,
          },
        },
        { upsert: true, new: true }
      )
    );
  }

  await Holiday.findOneAndUpdate(
    { institutionId: institution._id, name: 'Independence Day', date: new Date('2026-08-15') },
    { $set: { institutionId: institution._id, name: 'Independence Day', date: new Date('2026-08-15'), holidayType: 'PUBLIC', affectsAttendance: true } },
    { upsert: true }
  );

  // 5. Departments (6), Sections (12), Subjects (24), Faculty (36), Weekly Timetables (MON-SAT)
  const departments = [];
  const allSections: { dept: any; sec: any; prog: any; subjects: any[]; facs: any[] }[] = [];
  const DAYS: ('MON' | 'TUE' | 'WED' | 'THU' | 'FRI')[] = ['MON', 'TUE', 'WED', 'THU', 'FRI'];

  for (let dIdx = 0; dIdx < DEPARTMENTS_DATA.length; dIdx++) {
    const dInfo = DEPARTMENTS_DATA[dIdx];
    const dept = await Department.findOneAndUpdate(
      { institutionId: institution._id, code: dInfo.code },
      {
        $set: {
          institutionId: institution._id,
          campusId: campus._id,
          name: dInfo.name,
          code: dInfo.code,
          contactEmail: `${dInfo.code.toLowerCase()}@svce.campussync.example`,
        },
      },
      { upsert: true, new: true }
    );
    departments.push(dept);

    const prog = await Programme.findOneAndUpdate(
      { institutionId: institution._id, code: `BE_${dInfo.code}` },
      {
        $set: {
          institutionId: institution._id,
          departmentId: dept._id,
          name: `B.E. ${dInfo.name}`,
          code: `BE_${dInfo.code}`,
          degreeType: 'UG',
          durationYears: 4,
          totalSemesters: 8,
        },
      },
      { upsert: true, new: true }
    );

    await Batch.findOneAndUpdate(
      { institutionId: institution._id, programmeId: prog._id, name: '2024-2028' },
      { $set: { institutionId: institution._id, programmeId: prog._id, name: '2024-2028', startYear: 2024, endYear: 2028 } },
      { upsert: true }
    );

    const classroom = await Classroom.findOneAndUpdate(
      { institutionId: institution._id, code: `${dInfo.code}-LH1` },
      { $set: { institutionId: institution._id, campusId: campus._id, name: `${dInfo.code} Lecture Hall 1`, code: `${dInfo.code}-LH1`, capacity: 65 } },
      { upsert: true, new: true }
    );

    const deptSubjects = [];
    const subjSuffixes = ['Data Structures', 'Database Management Systems', 'Operating Systems', 'Computer Networks'];
    for (let sIdx = 0; sIdx < subjSuffixes.length; sIdx++) {
      deptSubjects.push(
        await Subject.findOneAndUpdate(
          { institutionId: institution._id, code: `${dInfo.code}50${sIdx + 1}` },
          {
            $set: {
              institutionId: institution._id,
              departmentId: dept._id,
              programmeId: prog._id,
              semesterNumber: 5,
              name: `${subjSuffixes[sIdx]} (${dInfo.code})`,
              code: `${dInfo.code}50${sIdx + 1}`,
              credits: 4,
              weeklyPeriods: 4,
            },
          },
          { upsert: true, new: true }
        )
      );
    }

    const deptFacs = [];
    for (let fIdx = 1; fIdx <= 6; fIdx++) {
      const isHod = fIdx === 1;
      const isAdvisor = fIdx === 2 || fIdx === 4;
      let email = `${dInfo.code.toLowerCase()}.fac${fIdx}@campussync.example`;
      if (dIdx === 0 && fIdx === 1) email = 'hod@campussync.example';
      if (dIdx === 0 && fIdx === 2) email = 'advisor@campussync.example';
      if (dIdx === 0 && fIdx === 3) email = 'faculty@campussync.example';

      const role: RoleName = isHod ? 'HOD' : isAdvisor ? 'CLASS_ADVISOR' : 'FACULTY';
      const user = await User.findOneAndUpdate(
        { email },
        {
          $setOnInsert: {
            institutionId: institution._id,
            campusId: campus._id,
            email,
            institutionalId: `FAC-${dInfo.code}-${fIdx}`,
            passwordHash,
            fullName: `Prof. ${dInfo.code} Faculty ${fIdx}`,
            role,
            additionalRoles: ['FACULTY'],
            status: 'active',
          },
        },
        { upsert: true, new: true }
      );

      const fac = await Faculty.findOneAndUpdate(
        { userId: user._id },
        {
          $set: {
            institutionId: institution._id,
            userId: user._id,
            employeeId: `EMP-${dInfo.code}-0${fIdx}`,
            fullName: user.fullName,
            email,
            phone: `98400${dIdx}${fIdx}000`,
            departmentId: dept._id,
            designation: isHod ? 'Professor & HOD' : 'Assistant Professor',
            isHod,
            isClassAdvisor: isAdvisor,
          },
        },
        { upsert: true, new: true }
      );
      deptFacs.push(fac);

      if (isHod) {
        dept.hodUserId = user._id;
        await dept.save();
      }
    }

    for (let secIdx = 0; secIdx < 2; secIdx++) {
      const secName = secIdx === 0 ? 'A' : 'B';
      const sec = await Section.findOneAndUpdate(
        { institutionId: institution._id, departmentId: dept._id, semesterId: currentSem._id, name: secName },
        {
          $set: {
            institutionId: institution._id,
            departmentId: dept._id,
            programmeId: prog._id,
            semesterId: currentSem._id,
            name: secName,
            classroomId: classroom._id,
          },
        },
        { upsert: true, new: true }
      );

      const advisorFac = secIdx === 0 ? deptFacs[1] : deptFacs[3];
      await ClassAdvisorAssignment.findOneAndUpdate(
        { institutionId: institution._id, academicYearId: acadYear._id, semesterId: currentSem._id, sectionId: sec._id, facultyId: advisorFac._id },
        { $set: { departmentId: dept._id, status: 'active' } },
        { upsert: true }
      );

      for (let sIdx = 0; sIdx < deptSubjects.length; sIdx++) {
        const sub = deptSubjects[sIdx];
        const fac = deptFacs[(sIdx + 2 + secIdx) % deptFacs.length];
        await FacultyAssignment.findOneAndUpdate(
          { institutionId: institution._id, facultyId: fac._id, semesterId: currentSem._id, sectionId: sec._id, subjectId: sub._id },
          { $set: { departmentId: dept._id, academicYearId: acadYear._id, status: 'active' } },
          { upsert: true }
        );

        for (const day of DAYS) {
          await Timetable.findOneAndUpdate(
            { institutionId: institution._id, semesterId: currentSem._id, sectionId: sec._id, dayOfWeek: day, periodNumber: sIdx + 1 },
            {
              $set: {
                departmentId: dept._id,
                academicYearId: acadYear._id,
                periodId: periods[sIdx]._id,
                startTime: periods[sIdx].startTime,
                endTime: periods[sIdx].endTime,
                subjectId: sub._id,
                facultyId: fac._id,
                classroomId: classroom._id,
              },
            },
            { upsert: true }
          );
        }
      }

      allSections.push({ dept, sec, prog, subjects: deptSubjects, facs: deptFacs });
    }
  }

  // 6. Students & Parents (Bulk-optimized and idempotent)
  const existingStudentsCount = await Student.countDocuments({ institutionId: institution._id });
  const createdStudents: any[] = [];

  if (existingStudentsCount < studentCount) {
    for (let i = 1; i <= studentCount; i++) {
      const secBundle = allSections[(i - 1) % allSections.length];
      const regNo = `2026${secBundle.dept.code}${String(i).padStart(3, '0')}`;
      const isDemo = i === 1;
      const stuEmail = isDemo ? 'student@campussync.example' : `student${i}@campussync.example`;

      const stuUser = await User.findOneAndUpdate(
        { email: stuEmail },
        {
          $setOnInsert: {
            institutionId: institution._id,
            email: stuEmail,
            institutionalId: regNo,
            passwordHash,
            fullName: isDemo ? 'Karthik Subramanian' : `Student ${secBundle.dept.code} ${i}`,
            role: 'STUDENT',
            status: 'active',
          },
        },
        { upsert: true, new: true }
      );

      const stu = await Student.findOneAndUpdate(
        { userId: stuUser._id },
        {
          $setOnInsert: {
            institutionId: institution._id,
            userId: stuUser._id,
            studentIdCode: `STU-${regNo}`,
            registerNumber: regNo,
            rollNumber: `${secBundle.dept.code}-${String(i).padStart(3, '0')}`,
            admissionNumber: `ADM-${regNo}`,
            fullName: stuUser.fullName,
            email: stuEmail,
            mobileNumber: `98000${String(i).padStart(5, '0')}`,
            departmentId: secBundle.dept._id,
            programmeId: secBundle.prog._id,
            academicYearId: acadYear._id,
            semesterId: currentSem._id,
            currentSemesterNumber: 5,
            sectionId: secBundle.sec._id,
            qrIdToken: `CSAI-STU-${crypto.createHash('md5').update(regNo).digest('hex').slice(0, 12).toUpperCase()}`,
          },
        },
        { upsert: true, new: true }
      );
      createdStudents.push(stu);

      await StudentEnrollment.findOneAndUpdate(
        { studentId: stu._id, academicYearId: acadYear._id, semesterId: currentSem._id, sectionId: secBundle.sec._id },
        {
          $setOnInsert: {
            institutionId: institution._id,
            departmentId: secBundle.dept._id,
            programmeId: secBundle.prog._id,
            rollNumber: stu.rollNumber,
            status: 'active',
          },
        },
        { upsert: true }
      );

      const parentEmail = isDemo ? 'parent@campussync.example' : `parent${i}@campussync.example`;
      const pUser = await User.findOneAndUpdate(
        { email: parentEmail },
        {
          $setOnInsert: {
            institutionId: institution._id,
            email: parentEmail,
            passwordHash,
            fullName: isDemo ? 'Subramanian R (Parent)' : `Parent of ${stu.fullName}`,
            role: 'PARENT',
            status: 'active',
          },
        },
        { upsert: true, new: true }
      );

      const parentDoc = await Parent.findOneAndUpdate(
        { userId: pUser._id },
        {
          $setOnInsert: {
            institutionId: institution._id,
            userId: pUser._id,
            fullName: pUser.fullName,
            email: parentEmail,
            mobileNumber: `97000${String(i).padStart(5, '0')}`,
          },
        },
        { upsert: true, new: true }
      );

      await ParentStudentLink.findOneAndUpdate(
        { parentId: parentDoc._id, studentId: stu._id },
        { $setOnInsert: { institutionId: institution._id, relationship: 'Father', isPrimary: true } },
        { upsert: true }
      );
    }
  } else {
    const allStus = await Student.find({ institutionId: institution._id }).sort({ registerNumber: 1 }).lean();
    createdStudents.push(...allStus);
  }

  // 7. Six Months Historical Attendance across ALL 12 Sections (~100 periods/student for 600 students when full)
  const existingSessions = await AttendanceSession.countDocuments({ institutionId: institution._id });
  const targetDays = demoOnly ? 20 : 104; // ~104 working days over 6 months (4 days/week * 26 weeks)
  if (existingSessions < allSections.length * targetDays) {
    const studentsBySection = new Map<string, any[]>();
    for (const stu of createdStudents) {
      const k = stu.sectionId.toString();
      if (!studentsBySection.has(k)) studentsBySection.set(k, []);
      studentsBySection.get(k)!.push(stu);
    }

    const recordBatch: any[] = [];
    for (const secBundle of allSections) {
      const secStudents = studentsBySection.get(secBundle.sec._id.toString()) || [];
      if (secStudents.length === 0) continue;

      for (let dayOffset = 1; dayOffset <= targetDays; dayOffset++) {
        const d = new Date(Date.now() - Math.floor(dayOffset * 1.7) * 86400000);
        const dateString = d.toISOString().split('T')[0];
        const subIdx = dayOffset % secBundle.subjects.length;
        const sub = secBundle.subjects[subIdx];
        const fac = secBundle.facs[(subIdx + 2) % secBundle.facs.length];

        const session = await AttendanceSession.findOneAndUpdate(
          { institutionId: institution._id, sectionId: secBundle.sec._id, subjectId: sub._id, dateString, periodNumber: (dayOffset % 4) + 1 },
          {
            $setOnInsert: {
              institutionId: institution._id,
              departmentId: secBundle.dept._id,
              academicYearId: acadYear._id,
              semesterId: currentSem._id,
              sectionId: secBundle.sec._id,
              subjectId: sub._id,
              facultyId: fac._id,
              date: d,
              dateString,
              periodNumber: (dayOffset % 4) + 1,
              method: 'MANUAL',
              status: 'FINALIZED',
              totalEligible: secStudents.length,
            },
          },
          { upsert: true, new: true }
        );

        for (let idx = 0; idx < secStudents.length; idx++) {
          const stu = secStudents[idx];
          const profile = idx % 6;
          // High (>90), Avg (78-88), Shortage (62-73), Critical (<58), Improving, Declining
          let prob = 0.85;
          if (profile === 0) prob = 0.94;
          else if (profile === 1) prob = 0.82;
          else if (profile === 2) prob = 0.68;
          else if (profile === 3) prob = 0.54;
          else if (profile === 4) prob = dayOffset < targetDays / 2 ? 0.92 : 0.65; // Improving recently (smaller dayOffset = more recent)
          else prob = dayOffset < targetDays / 2 ? 0.60 : 0.88; // Declining recently

          const status = ((dayOffset * 7 + idx * 3) % 100) / 100 < prob ? 'PRESENT' : 'ABSENT';
          recordBatch.push({
            institutionId: institution._id,
            sessionId: session._id,
            studentId: stu._id,
            departmentId: secBundle.dept._id,
            semesterId: currentSem._id,
            sectionId: secBundle.sec._id,
            subjectId: sub._id,
            facultyId: fac._id,
            date: d,
            dateString,
            periodNumber: session.periodNumber,
            status,
            markedByMethod: 'MANUAL',
          });
        }

        if (recordBatch.length >= 5000) {
          await AttendanceRecord.insertMany(recordBatch, { ordered: false }).catch(() => {});
          recordBatch.length = 0;
        }
      }
    }
    if (recordBatch.length > 0) {
      await AttendanceRecord.insertMany(recordBatch, { ordered: false }).catch(() => {});
    }
  }

  // 8. Late Entries (320 in full mode), Leaves (220), Gate Passes (120), Early Exits (80), Counselling (110), Notifications (550), Conversations (110), Enquiries (55), Corrections (55)
  const scale = demoOnly ? 0.1 : 1;
  const secOfficer = securityUsers[0];
  const advisorUser = await User.findOne({ email: 'advisor@campussync.example' });
  const hodUser = await User.findOne({ email: 'hod@campussync.example' });
  const facUser = await User.findOne({ email: 'faculty@campussync.example' });

  // Late Entries
  const existingLate = await LateEntry.countDocuments({ institutionId: institution._id });
  const targetLate = Math.ceil(320 * scale);
  if (existingLate < targetLate) {
    const reasons = ['Traffic', 'Transport delay', 'College bus delay', 'Personal reason', 'Health issue'] as const;
    for (let i = existingLate; i < targetLate; i++) {
      const stu = createdStudents[i % Math.min(80, createdStudents.length)];
      const d = new Date(Date.now() - (i % 60) * 86400000);
      const dateString = d.toISOString().split('T')[0];
      const ge = await GateEntry.create({
        institutionId: institution._id,
        studentId: stu._id,
        registerNumber: stu.registerNumber,
        entryType: 'ENTRY',
        timestamp: d,
        dateString,
        isLate: true,
        lateMinutes: 12 + (i % 35),
        recordedByUserId: secOfficer._id,
        verificationMethod: 'QR_SCAN',
      });
      await LateEntry.create({
        institutionId: institution._id,
        studentId: stu._id,
        departmentId: stu.departmentId,
        sectionId: stu.sectionId,
        gateEntryId: ge._id,
        registerNumber: stu.registerNumber,
        date: d,
        dateString,
        expectedArrivalTime: '09:00',
        actualArrivalTime: d,
        lateDurationMinutes: 12 + (i % 35),
        reason: reasons[i % reasons.length],
        recordedByUserId: secOfficer._id,
        escalationLevel: i % 7 === 0 ? 'HOD_REVIEW' : i % 5 === 0 ? 'ADVISOR_REVIEW' : i % 3 === 0 ? 'WARNING' : 'INFO',
        monthlyCountAtTime: (i % 7) + 1,
        parentAcknowledged: i % 2 === 0,
        parentAcknowledgedAt: i % 2 === 0 ? d : undefined,
      });
    }
  }

  // Leaves across all statuses
  const existingLeaves = await LeaveApplication.countDocuments({ institutionId: institution._id });
  const targetLeaves = Math.ceil(220 * scale);
  if (existingLeaves < targetLeaves) {
    const statuses = ['DRAFT', 'SUBMITTED', 'PENDING_PARENT', 'PENDING_ADVISOR', 'PENDING_HOD', 'APPROVED', 'REJECTED', 'WITHDRAWN', 'CANCELLED'] as const;
    for (let i = existingLeaves; i < targetLeaves; i++) {
      const stu = createdStudents[i % createdStudents.length];
      const lt = leaveTypes[i % leaveTypes.length];
      const status = statuses[i % statuses.length];
      await LeaveApplication.create({
        institutionId: institution._id,
        studentId: stu._id,
        departmentId: stu.departmentId,
        semesterId: stu.semesterId,
        sectionId: stu.sectionId,
        leaveTypeId: lt._id,
        leaveTypeName: lt.name,
        fromDate: new Date(Date.now() - (i % 45) * 86400000),
        toDate: new Date(Date.now() - (i % 45) * 86400000 + 86400000),
        totalDays: (i % 3) + 1,
        reason: `Seeded ${lt.name} request #${i + 1}`,
        status,
        parentConfirmed: !['DRAFT', 'PENDING_PARENT'].includes(status),
        rejectionReason: status === 'REJECTED' ? 'Insufficient supporting details' : undefined,
      });
    }
  }

  // Gate Passes & Early Exits
  const existingGp = await GatePass.countDocuments({ institutionId: institution._id });
  const targetGp = Math.ceil(120 * scale);
  if (existingGp < targetGp) {
    const gpStatuses = ['PENDING_ADVISOR', 'APPROVED', 'REJECTED', 'USED', 'EXPIRED', 'CLOSED'] as const;
    for (let i = existingGp; i < targetGp; i++) {
      const stu = createdStudents[i % createdStudents.length];
      const status = gpStatuses[i % gpStatuses.length];
      const d = new Date(Date.now() - (i % 30) * 86400000);
      const dateString = d.toISOString().split('T')[0];
      const gp = await GatePass.create({
        institutionId: institution._id,
        studentId: stu._id,
        departmentId: stu.departmentId,
        sectionId: stu.sectionId,
        date: d,
        dateString,
        requestedExitTime: '14:30',
        expectedReturnTime: '16:30',
        reason: `Seeded gate pass #${i + 1}`,
        status,
        passCode: `GP-SEED-${String(i + 1).padStart(4, '0')}`,
        qrToken: `SEED-GP-TOK-${crypto.randomBytes(6).toString('hex')}`,
        expiresAt: new Date(d.getTime() + 86400000),
        actualExitTime: ['USED', 'CLOSED'].includes(status) ? d : undefined,
        actualReturnTime: status === 'CLOSED' ? new Date(d.getTime() + 3600000) : undefined,
      });

      if (['USED', 'CLOSED'].includes(status) || i < Math.ceil(80 * scale)) {
        await EarlyExit.findOneAndUpdate(
          { gatePassId: gp._id },
          {
            $setOnInsert: {
              institutionId: institution._id,
              studentId: stu._id,
              departmentId: stu.departmentId,
              sectionId: stu.sectionId,
              gatePassId: gp._id,
              date: d,
              dateString,
              exitTime: d,
              returnTime: status === 'CLOSED' ? new Date(d.getTime() + 3600000) : undefined,
              reason: gp.reason,
              recordedByUserId: secOfficer._id,
              parentNotified: true,
            },
          },
          { upsert: true }
        );
      }
    }
  }

  // Counselling Records
  const existingCouns = await CounsellingRecord.countDocuments({ institutionId: institution._id });
  const targetCouns = Math.ceil(110 * scale);
  if (existingCouns < targetCouns && advisorUser) {
    const cCats = ['ATTENDANCE_SHORTAGE', 'REPEATED_LATE_ENTRY', 'CONSECUTIVE_ABSENCE', 'ACADEMIC_PERFORMANCE'] as const;
    for (let i = existingCouns; i < targetCouns; i++) {
      const stu = createdStudents[i % createdStudents.length];
      await CounsellingRecord.create({
        institutionId: institution._id,
        studentId: stu._id,
        departmentId: stu.departmentId,
        advisorUserId: advisorUser._id,
        concernCategory: cCats[i % cCats.length],
        discussionSummary: `Counselling discussion #${i + 1} with ${stu.fullName}.`,
        actionPlan: 'Weekly attendance check-in and parent sync.',
        status: i % 3 === 0 ? 'RESOLVED' : i % 2 === 0 ? 'IN_PROGRESS' : 'OPEN',
      });
    }
  }

  // Notifications & Deliveries
  const existingNotifs = await Notification.countDocuments({ institutionId: institution._id });
  const targetNotifs = Math.ceil(550 * scale);
  if (existingNotifs < targetNotifs) {
    const parentLinks = await ParentStudentLink.find({ institutionId: institution._id }).populate('parentId', 'userId email').limit(targetNotifs).lean();
    const notifDocs = [];
    const deliveryDocs = [];
    for (let i = 0; i < targetNotifs; i++) {
      const link = parentLinks[i % parentLinks.length];
      const pUserId = (link?.parentId as { userId?: any })?.userId || adminUser._id;
      const pEmail = (link?.parentId as { email?: string })?.email || 'parent@campussync.example';
      const ack = i < Math.ceil(220 * scale);
      notifDocs.push({
        institutionId: institution._id,
        recipientUserId: pUserId,
        studentId: link?.studentId,
        category: i % 2 === 0 ? 'ABSENCE' : 'LATE_ENTRY',
        title: `Campus Alert #${i + 1}`,
        message: `Automated attendance/gate notification #${i + 1}.`,
        priority: 'HIGH',
        requiresAcknowledgement: true,
        isRead: ack,
        isAcknowledged: ack,
        acknowledgedAt: ack ? new Date() : undefined,
      });
      deliveryDocs.push({
        institutionId: institution._id,
        recipientUserId: pUserId,
        recipientAddress: pEmail,
        channel: 'email',
        subject: `CampusSync AI Alert #${i + 1}`,
        body: `Notification body #${i + 1}`,
        status: 'OUTBOX_DEV',
      });
    }
    await Notification.insertMany(notifDocs);
    await NotificationDelivery.insertMany(deliveryDocs);
  }

  // Announcements (20+)
  const existingAnn = await Announcement.countDocuments({ institutionId: institution._id });
  const targetAnn = demoOnly ? 5 : 22;
  for (let i = existingAnn; i < targetAnn; i++) {
    await Announcement.create({
      institutionId: institution._id,
      title: `Campus Circular #${i + 1} — Academic & Attendance Notice`,
      content: `Important institutional announcement #${i + 1} for students, faculty, and parents.`,
      priority: i % 4 === 0 ? 'IMPORTANT' : 'NORMAL',
      publishedByUserId: adminUser._id,
    });
  }

  // Conversations & Messages (100+)
  const existingConv = await Conversation.countDocuments({ institutionId: institution._id });
  const targetConv = Math.ceil(110 * scale);
  if (existingConv < targetConv && facUser && advisorUser) {
    const parentLinks = await ParentStudentLink.find({ institutionId: institution._id }).populate('parentId', 'userId').limit(targetConv).lean();
    for (let i = existingConv; i < targetConv; i++) {
      const link = parentLinks[i % parentLinks.length];
      const pUid = (link?.parentId as { userId?: any })?.userId;
      if (!pUid) continue;
      const sender = i % 2 === 0 ? facUser._id : advisorUser._id;
      const conv = await Conversation.create({
        institutionId: institution._id,
        participantUserIds: [sender, pUid],
        studentId: link.studentId,
        subject: `Student Progress Thread #${i + 1}`,
        lastMessageText: 'Thank you for the update.',
        lastMessageAt: new Date(),
        createdByUserId: sender,
      });
      await Message.create([
        { institutionId: institution._id, conversationId: conv._id, senderUserId: sender, content: 'Please review recent attendance.' },
        { institutionId: institution._id, conversationId: conv._id, senderUserId: pUid, content: 'Thank you for the update.' },
      ]);
    }
  }

  // Contact Enquiries (50+)
  const existingEnq = await ContactEnquiry.countDocuments();
  const targetEnq = demoOnly ? 5 : 52;
  for (let i = existingEnq; i < targetEnq; i++) {
    await ContactEnquiry.create({
      name: `Enquirer ${i + 1}`,
      email: `enquiry${i + 1}@example.edu`,
      institutionName: `Partner College ${i + 1}`,
      subject: `CampusSync AI Enquiry #${i + 1}`,
      message: `Requesting institutional onboarding details #${i + 1}.`,
      status: i % 3 === 0 ? 'RESPONDED' : 'NEW',
    });
  }

  // Attendance Corrections (50+)
  const existingCorr = await AttendanceCorrection.countDocuments({ institutionId: institution._id });
  const targetCorr = Math.ceil(55 * scale);
  if (existingCorr < targetCorr && facUser && hodUser) {
    const absRecords = await AttendanceRecord.find({ institutionId: institution._id, status: 'ABSENT' }).limit(targetCorr).lean();
    for (let i = existingCorr; i < Math.min(targetCorr, absRecords.length); i++) {
      const rec = absRecords[i];
      await AttendanceCorrection.create({
        institutionId: institution._id,
        attendanceRecordId: rec._id,
        sessionId: rec.sessionId,
        studentId: rec.studentId,
        requestedByUserId: facUser._id,
        originalStatus: 'ABSENT',
        requestedStatus: 'PRESENT',
        reason: `Lab verification correction #${i + 1}`,
        status: i % 2 === 0 ? 'APPROVED' : 'PENDING',
        reviewedByUserId: i % 2 === 0 ? hodUser._id : undefined,
        reviewedAt: i % 2 === 0 ? new Date() : undefined,
      });
    }
  }

  // Audit Log entry for seed
  await AuditLog.create({
    institutionId: institution._id,
    actorId: adminUser._id,
    actorRole: 'COLLEGE_ADMIN',
    action: 'SEED_EXECUTION',
    resourceType: 'System',
    description: `Executed ${demoOnly ? 'demo' : 'full'} database seeder (${createdStudents.length} students)`,
  });

  return {
    institutions: 1,
    departments: departments.length,
    faculty: departments.length * 6,
    students: createdStudents.length,
    parents: await Parent.countDocuments({ institutionId: institution._id }),
    attendanceSessions: await AttendanceSession.countDocuments({ institutionId: institution._id }),
    attendanceRecords: await AttendanceRecord.countDocuments({ institutionId: institution._id }),
    lateEntries: await LateEntry.countDocuments({ institutionId: institution._id }),
    leaves: await LeaveApplication.countDocuments({ institutionId: institution._id }),
    gatePasses: await GatePass.countDocuments({ institutionId: institution._id }),
    earlyExits: await EarlyExit.countDocuments({ institutionId: institution._id }),
    counselling: await CounsellingRecord.countDocuments({ institutionId: institution._id }),
    notifications: await Notification.countDocuments({ institutionId: institution._id }),
    conversations: await Conversation.countDocuments({ institutionId: institution._id }),
    enquiries: await ContactEnquiry.countDocuments(),
    corrections: await AttendanceCorrection.countDocuments({ institutionId: institution._id }),
  };
}
