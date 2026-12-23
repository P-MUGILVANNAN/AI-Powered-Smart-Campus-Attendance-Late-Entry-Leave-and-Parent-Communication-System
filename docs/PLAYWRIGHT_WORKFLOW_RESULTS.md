# Playwright Workflow Results (All 20 Scenarios) — CampusSync AI

Executed live via `node scripts/run_full_20_e2e.mjs` using Microsoft Edge against running Frontend (`:5173`), Backend (`:5000`), and AI Service (`:8000`) with simultaneous browser contexts for all roles.

| # | Business Workflow Scenario | Status |
| :---: | :--- | :---: |
| 01 | Admin views/searches students & parent links on `/students` | PASS |
| 02 | Faculty submits & finalizes manual attendance | PASS |
| 03 | Student scans valid attendance QR in browser on `/qr-scan` | PASS |
| 04 | Duplicate and expired QR are rejected (`409` / `400`) | PASS |
| 05 | Parent receives absence notification in browser on `/communication` | PASS |
| 06 | Security late entry workflow & dashboard verified | PASS |
| 07 | Student applies for leave | PASS |
| 08 | Parent confirms leave | PASS |
| 09 | Advisor and HOD complete multi-stage leave approval | PASS |
| 10 | Student requests early exit gate pass | PASS |
| 11 | Security verifies gate pass and records return (`CLOSED`) | PASS |
| 12 | Parent views updated child attendance in browser | PASS |
| 13 | Faculty sends a direct message | PASS |
| 14 | Parent reads and replies in browser (`Direct Messages` tab) | PASS |
| 15 | Advisor creates and resolves counselling follow-up | PASS |
| 16 | Admin generates filtered reports in browser on `/reports` | PASS |
| 17 | Student asks Campus AI Assistant questions in browser | PASS |
| 18 | Attendance correction updates all affected records | PASS |
| 19 | Core application continues when AI service unavailable (deterministic fallback) | PASS |
| 20 | All 8 roles & 8 responsive viewports (`320px`–`1920px`) verified | PASS |

**Total:** `20 / 20 PASSED`
