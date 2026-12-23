# Report Verification Matrix (All 25 Reports) — CampusSync AI

Verified against the 600-student seeded database (`62,400` attendance records, `600` live AI predictions) via `backend/src/scripts/verifyPersistentAndSeeder.ts`. Every CSV, Excel (`ExcelJS` `.xlsx` zip load), and PDF (`%PDF-` header) export was parsed and validated.

| # | Report Type | Rows | CSV Bytes | XLSX Bytes | PDF Bytes | Status |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: |
| 01 | `daily_attendance` | 104 | 4,211 | 9,561 | 4,595 | PASS |
| 02 | `weekly_attendance` | 26 | 1,132 | 7,399 | 2,721 | PASS |
| 03 | `monthly_attendance` | 7 | 362 | 6,775 | 2,382 | PASS |
| 04 | `semester_attendance` | 1 | 85 | 6,512 | 2,213 | PASS |
| 05 | `subject_attendance` | 24 | 1,491 | 7,239 | 2,626 | PASS |
| 06 | `student_attendance` | 600 | 30,128 | 23,281 | 21,094 | PASS |
| 07 | `department_attendance` | 6 | 461 | 6,762 | 2,409 | PASS |
| 08 | `section_attendance` | 12 | 359 | 6,691 | 2,285 | PASS |
| 09 | `attendance_shortage` | 252 | 12,723 | 13,762 | 9,370 | PASS |
| 10 | `consecutive_absence` | 600 | 29,457 | 22,297 | 21,731 | PASS |
| 11 | `daily_late_entry` | 320 | 25,950 | 17,375 | 13,256 | PASS |
| 12 | `monthly_late_entry` | 320 | 25,950 | 17,375 | 13,255 | PASS |
| 13 | `repeated_late_arrival` | 80 | 3,745 | 9,074 | 4,894 | PASS |
| 14 | `leave_application` | 220 | 15,145 | 14,158 | 10,264 | PASS |
| 15 | `approved_leave` | 24 | 1,673 | 7,439 | 2,713 | PASS |
| 16 | `rejected_leave` | 24 | 1,637 | 7,431 | 2,702 | PASS |
| 17 | `gate_pass` | 120 | 9,366 | 11,159 | 6,201 | PASS |
| 18 | `early_exit` | 94 | 6,861 | 9,729 | 5,203 | PASS |
| 19 | `faculty_submission` | 1,248 | 96,585 | 42,071 | 38,430 | PASS |
| 20 | `parent_notification` | 550 | 45,483 | 20,130 | 17,220 | PASS |
| 21 | `parent_acknowledgement` | 160 | 11,741 | 10,814 | 7,271 | PASS |
| 22 | `ai_student_risk` | 600 | 38,739 | 25,725 | 21,849 | PASS |
| 23 | `attendance_prediction` | 600 | 44,175 | 27,553 | 21,732 | PASS |
| 24 | `counselling_followup` | 110 | 7,694 | 9,881 | 5,520 | PASS |
| 25 | `user_activity` | 2 | 300 | 6,622 | 2,318 | PASS |
