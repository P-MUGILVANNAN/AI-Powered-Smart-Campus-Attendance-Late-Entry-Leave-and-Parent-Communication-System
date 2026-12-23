# Full Seeder Results — CampusSync AI

Executed via `backend/src/scripts/verifyPersistentAndSeeder.ts` against a persistent `wiredTiger` MongoDB instance (`dbPath: .dev-mongodb-data`).

## Actual Collection Counts (Run 1 & Run 2 Idempotency + Restart Persistence)
| Collection | Run 1 Count | Run 2 Count | After Restart | Status |
| :--- | :---: | :---: | :---: | :---: |
| `Institution` | 1 | 1 | 1 | PASS |
| `Campus` | 1 | 1 | 1 | PASS |
| `Role` | 8 | 8 | 8 | PASS |
| `User` | 1,242 | 1,242 | 1,242 | PASS |
| `Department` | 6 | 6 | 6 | PASS |
| `Programme` | 6 | 6 | 6 | PASS |
| `AcademicYear` | 1 | 1 | 1 | PASS |
| `Semester` | 8 | 8 | 8 | PASS |
| `Section` | 12 | 12 | 12 | PASS |
| `Subject` | 24 | 24 | 24 | PASS |
| `Classroom` | 6 | 6 | 6 | PASS |
| `Period` | 6 | 6 | 6 | PASS |
| `Holiday` | 1 | 1 | 1 | PASS |
| `Faculty` | 36 | 36 | 36 | PASS |
| `Student` | 600 | 600 | 600 | PASS |
| `Parent` | 600 | 600 | 600 | PASS |
| `ParentStudentLink` | 600 | 600 | 600 | PASS |
| `StudentEnrollment` | 600 | 600 | 600 | PASS |
| `Timetable` | 240 | 240 | 240 | PASS |
| `AttendanceSession` | 1,248 | 1,248 | 1,248 | PASS |
| `AttendanceRecord` | 62,400 | 62,400 | 62,400 | PASS |
| `GateEntry` | 320 | 320 | 320 | PASS |
| `LateEntry` | 320 | 320 | 320 | PASS |
| `LeaveApplication` | 220 | 220 | 220 | PASS |
| `CounsellingRecord` | 110 | 110 | 110 | PASS |
| `Announcement` | 22 | 22 | 22 | PASS |
| `ContactEnquiry` | 52 | 52 | 52 | PASS |

**Coverage:** 104 attendance records per student across all 600 students, 6 departments, 12 sections, and 24 subjects. 100% idempotent across 2 runs and 100% persistent across `mongod` stop/restart.
