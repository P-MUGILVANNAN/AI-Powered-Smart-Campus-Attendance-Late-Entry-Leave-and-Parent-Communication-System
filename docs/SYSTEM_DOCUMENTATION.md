# CampusSync AI — Complete System Documentation

## 1. Project Overview
CampusSync AI (*Smarter Attendance. Connected Campus.*) is an AI-Powered Smart Campus Attendance, Late Entry, Leave, and Parent Communication System built for higher education institutions.

## 2. Abstract
Educational institutions struggle with fragmented attendance registers, delayed shortage alerts, manual leave paperwork, and lack of real-time parent communication. CampusSync AI unifies classroom attendance (Manual, Dynamic Rotating QR, Student ID), campus gate & late-entry monitoring, multi-stage leave approvals, digital one-time gate passes, real-time parent alerts, and Scikit-learn predictive analytics in a role-based MERN + Python FastAPI architecture.

## 3. Problem Statement
Manual attendance and disconnected gate/leave logs prevent timely intervention when students fall below institutional attendance requirements (75%), delay parent notifications, and create administrative overhead for faculty, class advisors, and HODs.

## 4. Existing System & 5. Limitations of Existing System
- Paper-based or spreadsheet attendance tracking with manual percentage calculations.
- No automated parent alerts for absences, late arrivals, or early campus exits.
- Physical leave forms and paper gate passes prone to loss or reuse.
- No predictive analytics to identify at-risk students early in the semester.

## 6. Proposed System
CampusSync AI provides a unified web ERP with 8 role-based portals, conflict-free weekly timetables, policy-aware attendance calculation, atomic gate-pass verification, automated multi-channel notifications, and a local Python FastAPI ML microservice.

## 7. Project Objectives
1. Automate classroom attendance via Manual, Rotating QR, and Student ID methods with database-level duplicate prevention.
2. Track campus gate arrivals and grace-period late entries separately from classroom attendance.
3. Digitize multi-stage leave (`Parent -> Class Advisor -> HOD`) and one-time QR gate pass workflows.
4. Deliver real-time Socket.IO, Email, SMS, and WhatsApp notifications to parents.
5. Predict attendance shortages and future attendance using trained Scikit-learn models.

## 8. Project Scope
Covers academic administration, student/faculty/parent management, timetables, attendance, late entries, leaves, gate passes, counselling, 25 institutional reports, background jobs, and AI analytics.

## 9. Hardware & 10. Software Requirements
- **Hardware:** Dual-core CPU (Quad-core recommended), 8 GB RAM (16 GB recommended for local ML + DB + Vite), 5 GB free disk space.
- **Software:** Node.js v20+, Python 3.11+, MongoDB 7.0+ (or MongoDB Atlas / Docker), Modern Browser (Chrome/Edge/Firefox).

## 11. Technology Stack
- **Frontend:** React 18, Vite, TypeScript, Tailwind CSS, Zustand, TanStack Query, React Router, Recharts, Framer Motion, Lucide React, Socket.IO Client.
- **Backend:** Node.js, Express, TypeScript, Mongoose, JWT (Access + Refresh Rotation), bcryptjs, Nodemailer, Socket.IO, Multer, ExcelJS, PDFKit, Node-cron, Helmet, Winston, Swagger.
- **AI/ML Service:** Python, FastAPI, Pandas, NumPy, Scikit-learn, Joblib, Pydantic.

## 12. System Architecture & 13. Module Descriptions
```mermaid
flowchart LR
    FE[React + Vite Frontend :5173] -->|REST /api/v1 & Socket.IO| BE[Node.js + Express Backend :5000]
    BE -->|Mongoose ODM| DB[(MongoDB :27017)]
    BE -->|Internal HTTP + Secret| AI[FastAPI ML Service :8000]
    AI -->|Loads| MODELS[(Joblib Models)]
```

## 14. User Role Descriptions
1. `SUPER_ADMIN`: Multi-institution governance, global settings, roles, and system health.
2. `COLLEGE_ADMIN`: Academic setup, users, students, faculty, parents, timetables, reports, and settings.
3. `HOD`: Department dashboard, escalated leave approvals, shortage monitoring, and department reports.
4. `FACULTY`: Assigned classes, manual/QR/ID attendance sessions, corrections, and announcements.
5. `CLASS_ADVISOR`: Assigned section monitoring, leave approvals, parent messaging, and counselling.
6. `SECURITY`: Campus gate entry, late recording, and one-time QR gate pass verification/return.
7. `STUDENT`: Attendance dashboard, recovery calculator, QR scan, leave/gate pass requests, AI insights.
8. `PARENT`: Multi-child switcher, attendance/late alerts, leave confirmation, acknowledgements, messaging.

## 15. Database Design & 16. Entity Relationship Diagram
58 Mongoose schemas with institution isolation and compound unique indexes.
```mermaid
erDiagram
    INSTITUTION ||--o{ DEPARTMENT : contains
    DEPARTMENT ||--o{ STUDENT : enrolls
    DEPARTMENT ||--o{ FACULTY : employs
    STUDENT ||--o{ ATTENDANCE_RECORD : has
    ATTENDANCE_SESSION ||--o{ ATTENDANCE_RECORD : records
    STUDENT ||--o{ LATE_ENTRY : logs
    STUDENT ||--o{ LEAVE_APPLICATION : submits
    STUDENT ||--o{ GATE_PASS : requests
    PARENT ||--o{ PARENT_STUDENT_LINK : links
    STUDENT ||--o{ PARENT_STUDENT_LINK : linked_to
```

## 17. Data Flow Diagrams (Level 0, Level 1, Level 2)
**DFD Level 0:**
```mermaid
flowchart LR
    Users[8 Role Users] -->|Requests| CS[CampusSync AI System]
    CS -->|Dashboards, Alerts, Reports| Users
```
**DFD Level 1:**
```mermaid
flowchart TD
    U[Faculty / Student / Security] --> Auth[Auth & RBAC]
    Auth --> Att[Attendance & QR Engine]
    Auth --> Gate[Gate & Late Engine]
    Auth --> Leave[Leave & GatePass Engine]
    Att --> DB[(MongoDB)]
    Gate --> DB
    Leave --> DB
    DB --> AI[FastAPI ML Service]
    DB --> Notif[Notification & Socket.IO]
```
**DFD Level 2 (Attendance & Alert Flow):**
```mermaid
flowchart TD
    F[Faculty] -->|Start QR/Manual| S[AttendanceSession]
    ST[Student] -->|Scan Token| V{Valid & Unexpired?}
    V -->|Yes| R[AttendanceRecord]
    V -->|No| E[400/409 Reject]
    F -->|Finalize| P[Parent Absence Alert]
```

## 18. Use Case Diagram
```mermaid
flowchart LR
    Admin((College Admin)) --> UC1[Manage Academics & Users]
    Faculty((Faculty)) --> UC2[Conduct Attendance]
    Student((Student)) --> UC3[Scan QR & Apply Leave]
    Security((Security)) --> UC4[Verify Gate Entry & Pass]
    Parent((Parent)) --> UC5[Confirm Leave & View Alerts]
```

## 19–22. Core Workflows (Attendance, Leave, Late Entry, Parent Communication)
- **Attendance:** Manual / Rotating QR / Student ID → Finalize → Notify Parents of Absentees.
- **Leave:** Student Apply → Parent Confirmation (if required) → Class Advisor → HOD (if >= 2 days) → Final Decision.
- **Late Entry:** Gate Scan → `Asia/Kolkata` 09:00 AM + 10m Grace Check → Record `lateDurationMinutes` & `minutesBeyondGrace` → Escalation (`INFO` / `WARNING` / `ADVISOR_REVIEW` / `HOD_REVIEW`).
- **Parent Communication:** Socket.IO real-time events + Nodemailer HTML email + configurable SMS/WhatsApp adapters (`OUTBOX_DEV` in development).

## 23–27. AI Architecture, Dataset, Features, Algorithms, Training & Evaluation
- **Dataset:** Synthetic 2,400-row multi-semester demonstration dataset (`SYNTHETIC_DEMONSTRATION_DATA`), 1,200 distinct students × 2 semesters, zero personal/demographic inputs.
- **Features:** `current_attendance_pct`, `total_conducted`, `total_attended`, `total_absent`, `recent_7d_pct`, `recent_14d_pct`, `recent_30d_pct`, `attendance_trend_delta`, `late_arrivals`, `approved_leave_days`, `consecutive_absences`, `remaining_periods`.
- **Algorithms:** `RandomForestClassifier` (selected over `LogisticRegression` & `GradientBoostingClassifier`), `RandomForestRegressor` / `LinearRegression` / `GradientBoostingRegressor`, `IsolationForest`, and `TF-IDF + LogisticRegression` (18 intent classes, 53 training examples covering English & Tanglish).
- **Evaluations:** Chronological (Sem 1 train/val, Sem 2 test: Acc `0.8892`, F1 `0.8388`, ROC-AUC `0.9620`) and Student-Disjoint (960 train students, 240 unseen test students: Acc `0.9104`, F1 `0.8608`, ROC-AUC `0.9648`).

## 28–35. API, Installation, Env, Seeder, Startup, Testing & Deployment
See [README.md](../README.md) and `/api/v1/docs` (Swagger).

### Portable Troubleshooting & Persistent MongoDB Notes
- **Persistent MongoDB:** Configure `MONGODB_URI=mongodb://127.0.0.1:27017/campus_sync_ai` in `backend/.env` for local `mongod` or Docker MongoDB (`docker compose up -d mongodb`), or use a MongoDB Atlas connection string.
- **Port Conflicts:** Ensure ports `5173` (Frontend), `5000` (Backend), and `8000` (AI Service) are free before starting services.
- **Optional External Channels (SMTP / SMS / WhatsApp):** Optional future integrations, disabled by default (`EXTERNAL_NOTIFICATIONS_ENABLED=false`). In-app notifications, Socket.IO real-time updates, and direct messaging operate without external credentials.
- **Local AI Startup & Seeding:** Start FastAPI (`uvicorn app.main:app --port 8000`) and run `npm run seed:ai` inside `backend/` to populate `StudentRiskAssessment`, `AttendancePrediction`, and `AIRecommendation` from live MongoDB attendance history.

## 36. Known Limitations, 37. Future Enhancements, 38. Conclusion
- External SMTP/SMS/WhatsApp providers require production credentials (`OUTBOX_DEV` used in development).
- Local `mongod` service is not installed on the verification host; persistence was verified via `mongodb-memory-server` with a `wiredTiger` disk `dbPath`.
- Future enhancements include native mobile apps and biometric hardware webhook integration.
- **Conclusion:** CampusSync AI delivers a complete, verified, modular campus attendance and parent communication platform.
