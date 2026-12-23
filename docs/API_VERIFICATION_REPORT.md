# API Verification Report — CampusSync AI

Base URL: `http://localhost:5000/api/v1` (Swagger Docs: `/api/v1/docs`)

## Verified Route Groups
- `/auth` (login, refresh, logout, logout-all, me, forgot-password, reset-password, change-password, login-history)
- `/users`, `/roles`
- `/institutions`, `/campuses`, `/departments`, `/programmes`, `/academic-years`, `/batches`, `/semesters`, `/sections`, `/subjects`, `/classrooms`, `/periods`, `/holidays`
- `/students`, `/enrollments`, `/faculty`, `/parents`, `/timetables`
- `/attendance`, `/attendance-sessions`, `/qr-attendance`, `/attendance-corrections`
- `/gate-entries`, `/late-entries`, `/leave-types`, `/leaves`, `/leave-approvals`, `/gate-passes`, `/early-exits`
- `/notifications`, `/notification-templates`, `/announcements`, `/conversations`, `/messages`
- `/counselling`, `/reports`, `/analytics`, `/dashboard`, `/ai`, `/settings`, `/audit-logs`, `/jobs`, `/import`, `/export`, `/enquiries`, `/health`

All route groups enforce JWT `authenticate`, role-based `authorize(...)`, Zod validation, and `resolveInstitutionFilter` tenant isolation.
