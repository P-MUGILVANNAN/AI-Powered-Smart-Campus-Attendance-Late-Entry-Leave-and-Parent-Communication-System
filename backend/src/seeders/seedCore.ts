import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import {
  AcademicYear,
  Announcement,
  AttendanceCorrection,
  AttendancePolicy,
  AttendanceRecord,
  AttendanceSession,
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
  StudentRiskAssessment,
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
      attendanceSessions: 120,
      attendanceRecords: studentCount * 20,
      lateEntries: 60,
      leaves: 30,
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

  // Policies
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

  // Leave Types
  const leaveTypeNames = [
    { name: 'Casual Leave', code: 'CL', requiresDocument: false, countsAsAttended: false },
    { name: 'Medical Leave', code: 'ML', requiresDocument: true, countsAsAttended: true },
    { name: 'On Duty', code: 'OD', requiresDocument: true, countsAsAttended: true },
    { name: 'Emergency Leave', code: 'EL', requiresDocument: false, countsAsAttended: false },
  ];
  const leaveTypes = [];
  for (const lt of leaveTypeNames) {
    const doc = await LeaveType.findOneAndUpdate(
      { institutionId: institution._id, code: lt.code },
      { $set: { ...lt, institutionId: institution._id } },
      { upsert: true, new: true }
    );
    leaveTypes.push(doc);
  }

  // 3. Super Admin & College Admin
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

  await User.findOneAndUpdate(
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
    { upsert: true }
  );

  // 4. Security Staff (4)
  for (let i = 1; i <= 4; i++) {
    const email = i === 1 ? 'security@campussync.example' : `security${i}@campussync.example`;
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
      { upsert: true }
    );
  }

  // 5. Academic Year, Semesters (8), Periods, Holidays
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
    const sem = await Semester.findOneAndUpdate(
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
    );
    semesters.push(sem);
  }
  const currentSem = semesters[4]; // Semester 5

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
    const per = await Period.findOneAndUpdate(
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
    );
    periods.push(per);
  }

  await Holiday.findOneAndUpdate(
    { institutionId: institution._id, name: 'Independence Day', date: new Date('2026-08-15') },
    { $set: { institutionId: institution._id, name: 'Independence Day', date: new Date('2026-08-15'), holidayType: 'PUBLIC', affectsAttendance: true } },
    { upsert: true }
  );

  // 6. Departments (6), Programmes, Sections, Subjects, Classrooms, Faculty (36)
  const departments = [];
  const sectionsByDept: Record<string, any[]> = {};
  const subjectsByDept: Record<string, any[]> = {};
  const facultyByDept: Record<string, any[]> = {};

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

    // Sections A & B
    sectionsByDept[dInfo.code] = [];
    for (const secName of ['A', 'B']) {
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
      sectionsByDept[dInfo.code].push({ sec, prog });
    }

    // 4 Subjects per department
    subjectsByDept[dInfo.code] = [];
    const subjSuffixes = ['Data Structures', 'Database Management Systems', 'Operating Systems', 'Computer Networks'];
    for (let sIdx = 0; sIdx < subjSuffixes.length; sIdx++) {
      const sub = await Subject.findOneAndUpdate(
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
      );
      subjectsByDept[dInfo.code].push(sub);
    }

    // 6 Faculty per department (36 total)
    facultyByDept[dInfo.code] = [];
    for (let fIdx = 1; fIdx <= 6; fIdx++) {
      const isHod = fIdx === 1;
      const isAdvisor = fIdx === 2;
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
      facultyByDept[dInfo.code].push(fac);

      if (isHod) {
        dept.hodUserId = user._id;
        await dept.save();
      }
    }

    // Assign faculty to subjects & class advisor for Section A
    const deptFacs = facultyByDept[dInfo.code];
    const secA = sectionsByDept[dInfo.code][0].sec;
    await ClassAdvisorAssignment.findOneAndUpdate(
      { institutionId: institution._id, academicYearId: acadYear._id, semesterId: currentSem._id, sectionId: secA._id, facultyId: deptFacs[1]._id },
      { $set: { departmentId: dept._id, status: 'active' } },
      { upsert: true }
    );

    for (let sIdx = 0; sIdx < subjectsByDept[dInfo.code].length; sIdx++) {
      const sub = subjectsByDept[dInfo.code][sIdx];
      const fac = deptFacs[(sIdx + 2) % deptFacs.length];
      await FacultyAssignment.findOneAndUpdate(
        { institutionId: institution._id, facultyId: fac._id, semesterId: currentSem._id, sectionId: secA._id, subjectId: sub._id },
        { $set: { departmentId: dept._id, academicYearId: acadYear._id, status: 'active' } },
        { upsert: true }
      );

      await Timetable.findOneAndUpdate(
        { institutionId: institution._id, semesterId: currentSem._id, sectionId: secA._id, dayOfWeek: 'MON', periodNumber: sIdx + 1 },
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

  // 7. Students (600) + Linked Parents
  const createdStudents = [];
  for (let i = 1; i <= studentCount; i++) {
    const deptIdx = (i - 1) % departments.length;
    const dept = departments[deptIdx];
    const secInfo = sectionsByDept[dept.code][(i - 1) % 2];
    const regNo = `2026${dept.code}${String(i).padStart(3, '0')}`;
    const isDemoStudent = i === 1;
    const stuEmail = isDemoStudent ? 'student@campussync.example' : `student${i}@campussync.example`;

    const stuUser = await User.findOneAndUpdate(
      { email: stuEmail },
      {
        $setOnInsert: {
          institutionId: institution._id,
          email: stuEmail,
          institutionalId: regNo,
          passwordHash,
          fullName: isDemoStudent ? 'Karthik Subramanian' : `Student ${dept.code} ${i}`,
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
          rollNumber: `${dept.code}-${String(i).padStart(3, '0')}`,
          admissionNumber: `ADM-${regNo}`,
          fullName: stuUser.fullName,
          email: stuEmail,
          mobileNumber: `98000${String(i).padStart(5, '0')}`,
          departmentId: dept._id,
          programmeId: secInfo.prog._id,
          academicYearId: acadYear._id,
          semesterId: currentSem._id,
          currentSemesterNumber: 5,
          sectionId: secInfo.sec._id,
          qrIdToken: `CSAI-STU-${crypto.createHash('md5').update(regNo).digest('hex').slice(0, 12).toUpperCase()}`,
        },
      },
      { upsert: true, new: true }
    );
    createdStudents.push(stu);

    await StudentEnrollment.findOneAndUpdate(
      { studentId: stu._id, academicYearId: acadYear._id, semesterId: currentSem._id, sectionId: secInfo.sec._id },
      {
        $setOnInsert: {
          institutionId: institution._id,
          departmentId: dept._id,
          programmeId: secInfo.prog._id,
          rollNumber: stu.rollNumber,
          status: 'active',
        },
      },
      { upsert: true }
    );

    // Link Parent for every seeded student (with realistic household mapping)
    {
      const parentEmail = isDemoStudent ? 'parent@campussync.example' : `parent${i}@campussync.example`;
      const pUser = await User.findOneAndUpdate(
        { email: parentEmail },
        {
          $setOnInsert: {
            institutionId: institution._id,
            email: parentEmail,
            passwordHash,
            fullName: isDemoStudent ? 'Subramanian R (Parent)' : `Parent of ${stu.fullName}`,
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
        { $set: { institutionId: institution._id, relationship: 'Father', isPrimary: true } },
        { upsert: true }
      );
    }
  }

  // 8. Historical Attendance Sessions & Records (6 months across CSE Sec A)
  const cseDept = departments[0];
  const cseSecA = sectionsByDept.CSE[0].sec;
  const cseSub = subjectsByDept.CSE[0];
  const cseSub2 = subjectsByDept.CSE[1];
  const cseFac = facultyByDept.CSE[2]; // faculty@campussync.example
  const cseSecAStudents = createdStudents.filter((s) => s.sectionId.toString() === cseSecA._id.toString()).slice(0, 30);

  let sessionCount = 0;
  let recordCount = 0;
  for (let dayOffset = 1; dayOffset <= 180; dayOffset += 3) {
    const d = new Date(Date.now() - dayOffset * 24 * 60 * 60 * 1000);
    const dateString = d.toISOString().split('T')[0];
    const targetSub = dayOffset % 2 === 0 ? cseSub2 : cseSub;

    const session = await AttendanceSession.findOneAndUpdate(
      { institutionId: institution._id, sectionId: cseSecA._id, subjectId: targetSub._id, dateString, periodNumber: 1 },
      {
        $setOnInsert: {
          institutionId: institution._id,
          departmentId: cseDept._id,
          academicYearId: acadYear._id,
          semesterId: currentSem._id,
          sectionId: cseSecA._id,
          subjectId: targetSub._id,
          facultyId: cseFac._id,
          date: d,
          dateString,
          periodNumber: 1,
          method: 'MANUAL',
          status: 'FINALIZED',
          totalEligible: cseSecAStudents.length,
        },
      },
      { upsert: true, new: true }
    );
    sessionCount++;

    for (let idx = 0; idx < cseSecAStudents.length; idx++) {
      const stu = cseSecAStudents[idx];
      // Varied profiles: some >90%, some 75-90%, some <75%
      const threshold = idx % 4 === 0 ? 0.92 : idx % 4 === 1 ? 0.80 : idx % 4 === 2 ? 0.68 : 0.55;
      const status = ((dayOffset + idx) % 20) / 20 < threshold ? 'PRESENT' : 'ABSENT';
      await AttendanceRecord.findOneAndUpdate(
        { sessionId: session._id, studentId: stu._id },
        {
          $setOnInsert: {
            institutionId: institution._id,
            sessionId: session._id,
            studentId: stu._id,
            departmentId: cseDept._id,
            semesterId: currentSem._id,
            sectionId: cseSecA._id,
            subjectId: targetSub._id,
            facultyId: cseFac._id,
            date: d,
            dateString,
            periodNumber: 1,
            status,
            markedByMethod: 'MANUAL',
          },
        },
        { upsert: true }
      );
      recordCount++;
    }
  }

  // 9. Sample Late Entries, Leaves, Gate Passes, Announcements, Enquiries
  const demoStu = createdStudents[0];
  if (demoStu) {
    const todayStr = new Date().toISOString().split('T')[0];
    const ge = await GateEntry.findOneAndUpdate(
      { institutionId: institution._id, studentId: demoStu._id, dateString: todayStr },
      {
        $setOnInsert: {
          institutionId: institution._id,
          studentId: demoStu._id,
          registerNumber: demoStu.registerNumber,
          entryType: 'ENTRY',
          dateString: todayStr,
          isLate: true,
          lateMinutes: 18,
          recordedByUserId: demoStu.userId,
          verificationMethod: 'QR_SCAN',
        },
      },
      { upsert: true, new: true }
    );

    await LateEntry.findOneAndUpdate(
      { institutionId: institution._id, studentId: demoStu._id, dateString: todayStr },
      {
        $setOnInsert: {
          institutionId: institution._id,
          studentId: demoStu._id,
          departmentId: demoStu.departmentId,
          sectionId: demoStu.sectionId,
          gateEntryId: ge._id,
          registerNumber: demoStu.registerNumber,
          date: new Date(),
          dateString: todayStr,
          expectedArrivalTime: '09:00',
          actualArrivalTime: new Date(),
          lateDurationMinutes: 18,
          reason: 'Traffic',
          recordedByUserId: demoStu.userId,
          escalationLevel: 'INFO',
        },
      },
      { upsert: true }
    );

    await LeaveApplication.findOneAndUpdate(
      { institutionId: institution._id, studentId: demoStu._id, reason: 'Attending inter-college technical symposium' },
      {
        $setOnInsert: {
          institutionId: institution._id,
          studentId: demoStu._id,
          departmentId: demoStu.departmentId,
          semesterId: demoStu.semesterId,
          sectionId: demoStu.sectionId,
          leaveTypeId: leaveTypes[2]._id,
          leaveTypeName: leaveTypes[2].name,
          fromDate: new Date(Date.now() + 2 * 86400000),
          toDate: new Date(Date.now() + 2 * 86400000),
          totalDays: 1,
          reason: 'Attending inter-college technical symposium',
          status: 'PENDING_ADVISOR',
          parentConfirmed: true,
        },
      },
      { upsert: true }
    );

    const advisorUser = await User.findOne({ email: 'advisor@campussync.example' });
    if (advisorUser) {
      await CounsellingRecord.findOneAndUpdate(
        { institutionId: institution._id, studentId: demoStu._id, concernCategory: 'ATTENDANCE_SHORTAGE' },
        {
          $setOnInsert: {
            institutionId: institution._id,
            studentId: demoStu._id,
            departmentId: demoStu.departmentId,
            advisorUserId: advisorUser._id,
            discussionSummary: 'Reviewed attendance progress and upcoming lab schedule.',
            actionPlan: 'Attend all morning sessions for the next 2 weeks.',
            status: 'IN_PROGRESS',
          },
        },
        { upsert: true }
      );
    }

    await StudentRiskAssessment.findOneAndUpdate(
      { institutionId: institution._id, studentId: demoStu._id },
      {
        $setOnInsert: {
          institutionId: institution._id,
          studentId: demoStu._id,
          departmentId: demoStu.departmentId,
          semesterId: demoStu.semesterId,
          riskCategory: 'Low Risk',
          shortageProbability: 0.12,
          currentAttendancePercentage: 85,
          modelVersion: '1.0.0',
        },
      },
      { upsert: true }
    );
  }

  await Announcement.findOneAndUpdate(
    { institutionId: institution._id, title: 'Welcome to Semester 5 — CampusSync AI Live' },
    {
      $setOnInsert: {
        institutionId: institution._id,
        title: 'Welcome to Semester 5 — CampusSync AI Live',
        content: 'All students and parents can now track attendance, late entries, and leave approvals in real time.',
        priority: 'IMPORTANT',
        publishedByUserId: (await User.findOne({ email: 'admin@campussync.example' }))!._id,
      },
    },
    { upsert: true }
  );

  await ContactEnquiry.findOneAndUpdate(
    { email: 'dean.academic@example.edu', subject: 'CampusSync AI Demo Request' },
    {
      $setOnInsert: {
        name: 'Dr. Ramesh Babu',
        email: 'dean.academic@example.edu',
        institutionName: 'Southern Institute of Technology',
        subject: 'CampusSync AI Demo Request',
        message: 'Interested in deploying CampusSync AI for 2,000 students.',
        status: 'NEW',
      },
    },
    { upsert: true }
  );

  return {
    institutions: 1,
    departments: departments.length,
    faculty: departments.length * 6,
    students: createdStudents.length,
    parents: createdStudents.length,
    attendanceSessions: sessionCount,
    attendanceRecords: recordCount,
    lateEntries: 1,
    leaves: 1,
  };
}
