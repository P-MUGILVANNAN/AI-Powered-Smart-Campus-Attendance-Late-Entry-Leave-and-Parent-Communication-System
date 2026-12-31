# AI-Powered-Smart-Campus-Attendance-Late-Entry-Leave-and-Parent-Communication-System
# CampusSync AI

**Smarter Attendance. Connected Campus.**

**AI-Powered Smart Campus Attendance, Late Entry, Leave and Parent Communication System**

CampusSync AI is a full-stack educational ERP combining a **React + TypeScript + Tailwind CSS** frontend, a **Node.js + Express + MongoDB + Socket.IO** backend, and a **Python FastAPI + Scikit-learn** machine learning microservice.

---

## Architecture Overview

```mermaid
flowchart LR
    FE[React + Vite Frontend :5173] -->|REST /api/v1 & Socket.IO| BE[Node.js + Express Backend :5000]
    BE -->|Mongoose ODM| DB[(MongoDB :27017)]
    BE -->|Internal HTTP + Secret| AI[FastAPI ML Service :8000]
    AI -->|Loads| MODELS[(Saved Joblib Models)]
```

---

## Quick Start (Local Development)

### 1. Environment Configuration

Copy `.env.example` to `.env` in each service directory:
- `backend/.env.example` → `backend/.env`
- `frontend/.env.example` → `frontend/.env`
- `ai-service/.env.example` → `ai-service/.env`

### 2. AI/ML Service (Python FastAPI)

**Windows PowerShell:**
```powershell
cd ai-service
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m app.training.train
uvicorn app.main:app --reload --port 8000
```

**Linux / macOS:**
```bash
cd ai-service
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python -m app.training.train
uvicorn app.main:app --reload --port 8000
```

### 3. Backend (Node.js + Express + MongoDB)

Ensure MongoDB is running locally on `mongodb://127.0.0.1:27017/campus_sync_ai` (or configure MongoDB Atlas in `backend/.env`).

```bash
cd backend
npm install
npm run seed
npm run dev
```

Available seeder commands:
- `npm run seed` — Full idempotent seed (600 students, 6 departments, 36 faculty, historical attendance)
- `npm run seed:dry-run` — Preview seed counts without writing
- `npm run seed:demo` — Lightweight demo seed
- `npm run seed:reset` — Drop dev database and re-seed (blocked in production)

### 4. Frontend (React + Vite)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Swagger API Docs are available at `http://localhost:5000/api/v1/docs`.

---

## Demo Login Accounts

All demo accounts use the password configured in `backend/.env` (`DEMO_PASSWORD`, default `Demo@2026!`):

| Role | Email |
| :--- | :--- |
| Super Admin | `superadmin@campussync.example` |
| College Admin | `admin@campussync.example` |
| HOD | `hod@campussync.example` |
| Faculty | `faculty@campussync.example` |
| Class Advisor | `advisor@campussync.example` |
| Security | `security@campussync.example` |
| Student | `student@campussync.example` |
| Parent | `parent@campussync.example` |

---

## Running Automated Tests

- **Backend Integration Tests (Vitest + Supertest + MongoDB Memory Server):**
  ```bash
  cd backend && npm test
  ```
- **Frontend Unit Tests (Vitest + React Testing Library):**
  ```bash
  cd frontend && npm test
  ```
- **AI Service Tests (Pytest):**
  ```bash
  cd ai-service && pytest -v
  ```

---

## Docker Deployment

```bash
docker compose up --build
```
