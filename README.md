# CarePulse — Hospital Appointment & Prescription Platform

Full-stack hospital scheduling, slot generation, appointment booking, automated reminders, digital prescriptions (PDF), walk-in desk, and clinical analytics platform.

## Architecture & Tech Stack

- **Backend (`backend/`)**: Node.js, Express, MongoDB + Mongoose, JWT + bcrypt, Zod validation, Helmet, express-rate-limit, express-mongo-sanitize, Socket.io (live slot updates), PDFKit (Rx PDFs), Nodemailer, node-cron + optional BullMQ/Redis reminders, Jest + Supertest.
- **Frontend (`frontend/`)**: React 18, Vite, Tailwind CSS, React Router, React Hook Form + Zod, `react-day-picker`, Recharts, Lucide icons, Socket.io Client.
- **Zero-config local dev**: When `MONGODB_URI` is empty or `USE_IN_MEMORY_DB=true`, the backend boots an in-memory MongoDB server and auto-seeds departments, 6 doctors, schedules, patients, admin/receptionist accounts, and sample appointments.

## Quick Start (Local Development)

### 1. Backend
```bash
cd backend
npm install
npm run dev
```
API runs at `http://localhost:5000`.

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```
App runs at `http://localhost:5173`.

## Demo Credentials (Auto-Seeded)

| Role | Email | Password |
| --- | --- | --- |
| Patient | `patient@carepulse.local` | `Password123!` |
| Doctor | `elena.rostova@carepulse.local` | `Password123!` |
| Admin | `admin@carepulse.local` | `Password123!` |
| Receptionist | `reception@carepulse.local` | `Password123!` |

## Key Engineering Highlights

- **Double-Booking Prevention**: Unique partial index on `(doctor, date, startTime)` for active statuses (`booked`, `confirmed`, `completed`), paired with optional Mongoose transactions on replica sets (`withOptionalTransaction`), ensuring simultaneous booking requests yield one `201 Created` and `409 Conflict` for duplicates while allowing cancelled slots to be rebooked.
- **On-the-Fly Slot Generation**: Computes slots dynamically from weekly `Availability`, `slotDuration`, `breaks`, `LeaveException` (full-day or partial), active `Appointment`s, and current UTC time.
- **Automated Reminders**: Uses BullMQ + Redis when `REDIS_URL` is provided, and falls back to a `node-cron` scheduler for 24h and 1h reminders without duplicate sends.
- **Prescription Privacy & PDF Export**: Role + ownership checks ensure only the patient, prescribing doctor, or admin/receptionist can view or stream the PDFKit prescription.

## Testing & Linting

```bash
cd backend
npm test
npm run lint

cd ../frontend
npm run lint
npm run build
```

## Docker Deployment

```bash
docker compose up --build
```
- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:5000`

