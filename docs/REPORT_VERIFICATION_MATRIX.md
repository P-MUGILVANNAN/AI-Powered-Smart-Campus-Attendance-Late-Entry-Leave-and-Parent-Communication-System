# Report Verification Matrix (All 25 Reports) — CampusSync AI

Verified against the 600-student seeded database via `backend/src/scripts/verifyPersistentAndSeeder.ts` for JSON API, CSV, Excel (`.xlsx`), and PDF exports.

| # | Report Type | Rows | CSV Bytes | PDF Bytes | Excel Status | Status |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: |
| 01 | `daily_attendance` | 60 | 2,351 | 4,010 | 200 OK | PASS |
| 02 | `weekly_attendance` | 60 | 2,351 | 4,014 | 200 OK | PASS |
| 03 | `monthly_attendance` | 7 | 329 | 2,351 | 200 OK | PASS |
| 04 | `semester_attendance` | 30 | 1,433 | 2,692 | 200 OK | PASS |
| 05 | `subject_attendance` | 2 | 182 | 2,282 | 200 OK | PASS |
| 06 | `student_attendance` | 30 | 1,433 | 2,688 | 200 OK | PASS |
| 07 | `department_attendance` | 1 | 136 | 2,244 | 200 OK | PASS |
| 08 | `section_attendance` | 1 | 73 | 2,208 | 200 OK | PASS |
| 09 | `attendance_shortage` | 14 | 702 | 2,442 | 200 OK | PASS |
| 10 | `consecutive_absence` | 30 | 1,516 | 2,728 | 200 OK | PASS |
| 11 | `daily_late_entry` | 1 | 155 | 2,300 | 200 OK | PASS |
| 12 | `monthly_late_entry` | 1 | 155 | 2,298 | 200 OK | PASS |
| 13 | `repeated_late_arrival` | 1 | 155 | 2,299 | 200 OK | PASS |
| 14 | `leave_application` | 1 | 138 | 2,283 | 200 OK | PASS |
| 15 | `approved_leave` | 0 | 65 | 2,195 | 200 OK | PASS |
| 16 | `rejected_leave` | 0 | 65 | 2,193 | 200 OK | PASS |
| 17 | `gate_pass` | 0 | 68 | 2,180 | 200 OK | PASS |
| 18 | `early_exit` | 0 | 57 | 2,172 | 200 OK | PASS |
| 19 | `faculty_submission` | 60 | 4,693 | 4,077 | 200 OK | PASS |
| 20 | `parent_notification` | 0 | 50 | 2,179 | 200 OK | PASS |
| 21 | `parent_acknowledgement` | 0 | 62 | 2,183 | 200 OK | PASS |
| 22 | `ai_student_risk` | 1 | 143 | 2,266 | 200 OK | PASS |
| 23 | `attendance_prediction` | 0 | 76 | 2,198 | 200 OK | PASS |
| 24 | `counselling_followup` | 1 | 132 | 2,290 | 200 OK | PASS |
| 25 | `user_activity` | 0 | 48 | 2,166 | 200 OK | PASS |
