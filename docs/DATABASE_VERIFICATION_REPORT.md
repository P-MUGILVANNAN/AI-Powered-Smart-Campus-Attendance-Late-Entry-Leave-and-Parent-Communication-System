# Database Verification Report — CampusSync AI

## Environment Note
A local standalone `mongod` binary/service and Docker daemon are not installed on this Windows machine. Database verification was executed against an isolated `mongodb-memory-server` MongoDB instance (v7.x compatible) during both the Vitest/Supertest integration suite (`11/11` passed) and the live multi-service E2E verification run.

## Verified Properties
- **Schemas:** All 58 Mongoose schemas in `backend/src/models/index.ts` compile, register indexes, and validate documents.
- **Unique & Compound Indexes:** Verified duplicate prevention on `AttendanceRecord` (`sessionId + studentId`), `Student` (`institutionId + registerNumber`), `Timetable` (`institutionId + semesterId + sectionId + dayOfWeek + periodNumber`), and `GatePass` (`passCode`, `qrToken`).
- **Seeder Idempotency:** Running `seedDatabase()` twice produced identical student counts (30 in demo mode; 600 configured for full `npm run seed`).
- **Demo Cohort Coverage:** Demo run seeded 1 institution, 6 departments, 36 faculty, 30 demo students (600 in full mode), 30 linked parents, 60 historical attendance sessions, 1,800 attendance records, late entries, leave applications, counselling records, and AI risk assessments.
