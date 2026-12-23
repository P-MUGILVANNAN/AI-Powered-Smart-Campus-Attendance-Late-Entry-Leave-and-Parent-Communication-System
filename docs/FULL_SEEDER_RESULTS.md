# Full Seeder Results — CampusSync AI

Executed via `backend/src/scripts/verifyPersistentAndSeeder.ts` against a persistent `wiredTiger` MongoDB instance (`dbPath: .dev-mongodb-data`).

## Actual Collection Counts (Run 1 & Run 2 Idempotency)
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
| `Timetable` | 24 | 24 | 24 | PASS |
| `AttendanceSession` | 60 | 60 | 60 | PASS |
| `AttendanceRecord` | 1,800 | 1,800 | 1,800 | PASS |
| `GateEntry` | 1 | 1 | 1 | PASS |
| `LateEntry` | 1 | 1 | 1 | PASS |
| `LeaveApplication` | 1 | 1 | 1 | PASS |
| `CounsellingRecord` | 1 | 1 | 1 | PASS |
| `StudentRiskAssessment` | 1 | 1 | 1 | PASS |
| `Announcement` | 1 | 1 | 1 | PASS |
| `ContactEnquiry` | 1 | 1 | 1 | PASS |

**Result:** 100% idempotent across 2 runs and 100% persistent across `mongod` stop/restart.
