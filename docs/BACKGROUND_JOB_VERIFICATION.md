# Background Job Verification — CampusSync AI

All 14 scheduled jobs in `backend/src/jobs/scheduler.ts` (configured with `timezone: 'Asia/Kolkata'`, holiday awareness, and concurrent execution lock) were executed via `runJobManually()` and verified in the `ScheduledJob` collection (`lastStatus: 'SUCCESS'`).

| # | Job Name | Cron Expression | Execution Status |
| :---: | :--- | :--- | :---: |
| 01 | `daily_attendance_summary` | `30 17 * * 1-6` | PASS |
| 02 | `pending_attendance_reminders` | `0 16 * * 1-6` | PASS |
| 03 | `absence_alerts` | `45 17 * * 1-6` | PASS |
| 04 | `late_escalation` | `0 11 * * 1-6` | PASS |
| 05 | `attendance_shortage_detection` | `0 18 * * 1-6` | PASS |
| 06 | `weekly_parent_summary` | `0 18 * * 6` | PASS |
| 07 | `monthly_attendance_reports` | `0 7 1 * *` | PASS |
| 08 | `leave_approval_reminders` | `0 10 * * 1-6` | PASS |
| 09 | `gate_pass_expiry` | `*/15 * * * *` | PASS |
| 10 | `ai_risk_recalculation` | `0 19 * * 0` | PASS |
| 11 | `attendance_prediction_refresh` | `30 19 * * 0` | PASS |
| 12 | `notification_retry` | `*/30 * * * *` | PASS |
| 13 | `counselling_reminders` | `0 9 * * 1-6` | PASS |
| 14 | `refresh_session_cleanup` | `0 2 * * *` | PASS |
