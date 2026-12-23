# Role & Permission Matrix — CampusSync AI

| Capability / Module | SUPER_ADMIN | COLLEGE_ADMIN | HOD | FACULTY | CLASS_ADVISOR | SECURITY | STUDENT | PARENT |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Institutions & Global Settings | RW | - | - | - | - | - | - | - |
| Academic Setup (Depts, Semesters, Subjects) | RW | RW | R | R | R | - | R | - |
| Users, Roles & Security Staff | RW | RW | - | - | - | - | - | - |
| Student Management & Bulk Import | RW | RW | R (Dept) | R (Assigned) | R (Assigned) | R (Gate) | Self | Linked Child |
| Timetable Management | RW | RW | RW | R | R | - | R | - |
| Manual & QR Attendance Sessions | RW | RW | RW | RW (Assigned) | RW (Assigned) | - | Scan QR | - |
| Gate Entry & Late Recording | RW | RW | R (Dept) | - | R (Assigned) | RW | Self | Linked Child |
| Leave Approval Workflow | RW | RW | Approve (Escalated) | - | Approve | - | Apply/Withdraw | Confirm |
| Digital Gate Pass Verification | RW | RW | Approve | - | Approve | Verify/Return | Request | - |
| Counselling & Follow-ups | RW | RW | RW (Dept) | - | RW | - | - | - |
| Reports & Exports (PDF/Excel/CSV) | RW | RW | R (Dept) | R (Assigned) | R (Assigned) | R (Gate) | - | R (Linked) |
| AI Predictions & Assistant | RW | RW | RW | R | RW | - | Self | Linked Child |
