# End-to-End Test Report — CampusSync AI

## Automated Test Suites Executed
1. **Backend Integration Tests (`cd backend && npm test`):** **11 passed, 0 failed** (`src/tests/integration.test.ts` with `mongodb-memory-server`)
   - Seeder idempotency (run twice)
   - QR attendance start, scan, duplicate rejection (`409`), expiry rejection (`400`), and parent absence notification
   - Late entry calculation & boundaries (`08:55`, `09:00`, `09:10`, `09:11` IST) + 5-min duplicate rejection (`409`)
   - Multi-stage leave workflow (`Student -> Parent -> Class Advisor -> HOD`)
   - Digital gate pass approval, atomic one-time verification, reuse rejection (`400`), and return closure (`CLOSED`)
   - Authorization boundaries (Parent denied unrelated student `403`, Faculty denied unassigned class `403`)
   - All 6 Attendance Calculation Engine edge cases (70/100->20, 60/80->0, 90/100->20 missable, 0/0->N/A, 74/100->4, 80/100@100%->impossible)
   - Attendance correction approval updating records & CSV/department report exports
   - Enrollments, analytics overview, and manual scheduled job execution (`gate_pass_expiry`)
2. **Frontend Unit Tests (`cd frontend && npm test`):** **4 passed, 0 failed** (`src/tests/app.test.tsx`)
3. **AI Service Tests (`cd ai-service && .\.venv\Scripts\python.exe -m pytest -v`):** **5 passed, 0 failed** (`tests/test_ai_service.py`)
4. **Live Multi-Service & Playwright E2E (`scripts/run_e2e.mjs` with Microsoft Edge):**
   - Verified `/api/v1/health` (`healthy`) and `:8000/health` (`healthy`, `models_ready: true`)
   - Verified all 8 demo role logins (`SUPER_ADMIN`, `COLLEGE_ADMIN`, `HOD`, `FACULTY`, `CLASS_ADVISOR`, `SECURITY`, `STUDENT`, `PARENT`)
   - Verified live AI bridge & Assistant response
   - Submitted public contact enquiry in browser
   - Logged in as College Admin in browser, navigated all 16 admin routes with 0 page errors and 0 horizontal overflow
   - Opened Campus AI Assistant widget in browser
