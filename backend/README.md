# CarePulse — Hospital Appointment Management System (Backend API)

RESTful API and real-time scheduling backend for the **CarePulse Hospital Appointment Management System**, built with **Node.js**, **Express**, **MongoDB (Mongoose)**, **Socket.IO**, **PDFKit**, **Nodemailer**, and **node-cron / BullMQ**.

---

## Table of Contents

- [1. Overview](#1-overview)
- [2. Technologies & Packages](#2-technologies--packages)
- [3. Folder Structure](#3-folder-structure)
- [4. Architecture & Request Flow](#4-architecture--request-flow)
- [5. Core Features](#5-core-features)
- [6. Authentication & Role-Based Authorization](#6-authentication--role-based-authorization)
- [7. Database Models & Indexes](#7-database-models--indexes)
- [8. API Documentation](#8-api-documentation)
  - [Health Check](#health-check)
  - [Auth (`/api/auth`)](#auth-apiauth)
  - [Departments (`/api/departments`)](#departments-apidepartments)
  - [Doctors & Slots (`/api/doctors`)](#doctors--slots-apidoctors)
  - [Availability & Leaves (`/api/availability`)](#availability--leaves-apiavailability)
  - [Appointments (`/api/appointments`)](#appointments-apiappointments)
  - [Prescriptions & PDF (`/api/prescriptions`)](#prescriptions--pdf-apiprescriptions)
  - [Reports, Patients & Notifications (`/api/reports`)](#reports-patients--notifications-apireports)
- [9. Environment Variables](#9-environment-variables)
- [10. Installation & Setup](#10-installation--setup)
- [11. Database Connection & Seed Data](#11-database-connection--seed-data)
- [12. Available Scripts](#12-available-scripts)
- [13. Testing](#13-testing)
- [14. Docker & Deployment](#14-docker--deployment)
- [15. Security Considerations](#15-security-considerations)
- [16. Future Improvements](#16-future-improvements)

---

## 1. Overview

The CarePulse backend powers appointment discovery, dynamic consultation slot calculation, concurrency-safe booking, cancellation/rescheduling rules, walk-in registration, digital prescription authoring with PDF export, automated email reminders, real-time slot updates, and hospital operations analytics.

It supports both:
- **Zero-config local development**: Automatically starts `mongodb-memory-server` and seeds sample departments, doctors, patients, staff accounts, appointments, and a prescription when `MONGODB_URI` is empty or `USE_IN_MEMORY_DB=true`.
- **Production external services**: Connects to MongoDB / MongoDB Atlas (with replica-set transactions via `withOptionalTransaction`), Redis + BullMQ for delayed reminder jobs, and external SMTP via Nodemailer.

---

## 2. Technologies & Packages

### Production Dependencies (`package.json`)

| Package | Version | Purpose |
| --- | --- | --- |
| `express` | `^4.21.2` | HTTP server, routing, and middleware pipeline |
| `mongoose` | `^8.9.5` | MongoDB ODM, schemas, indexes, and aggregations |
| `mongodb-memory-server` | `^10.1.3` | In-memory MongoDB for zero-config dev and Jest tests |
| `jsonwebtoken` | `^9.0.2` | JWT signing and verification |
| `bcryptjs` | `^2.4.3` | Password hashing (`genSalt(10)`) and comparison |
| `zod` | `^3.24.1` | Request body schema validation |
| `helmet` | `^8.0.0` | Security HTTP headers |
| `cors` | `^2.8.5` | Cross-Origin Resource Sharing configuration |
| `express-rate-limit` | `^7.5.0` | Global `/api` rate limiting (500 req / 15 min) |
| `express-mongo-sanitize` | `^2.2.0` | Sanitizes `$` and `.` keys against NoSQL injection |
| `morgan` | `^1.10.0` | HTTP request logging in `development` mode |
| `socket.io` | `^4.8.1` | Real-time `slots:updated` WebSocket broadcasts |
| `pdfkit` | `^0.16.0` | Streaming A4 PDF prescription generation |
| `nodemailer` | `^6.9.16` | Email delivery (SMTP or `jsonTransport` fallback) |
| `node-cron` | `^3.0.3` | Minute-interval reminder scheduler fallback |
| `bullmq` | `^5.34.3` | Delayed 24h / 1h reminder queue when `REDIS_URL` is set |
| `ioredis` | `^5.4.2` | Redis client used by BullMQ |
| `date-fns` | `^4.1.0` | Date utility dependency |
| `dotenv` | `^16.4.7` | Loads `.env` environment variables |

### Development Dependencies (`package.json`)

| Package | Version | Purpose |
| --- | --- | --- |
| `jest` | `^29.7.0` | Test runner |
| `supertest` | `^7.0.0` | HTTP endpoint integration testing |
| `cross-env` | `^7.0.3` | Sets `NODE_ENV=test` across Windows/POSIX shells |
| `nodemon` | `^3.1.9` | Auto-restarts development server on file changes |
| `eslint` | `^9.18.0` | Code linting (`eslint src tests`) |
| `globals` | `^15.14.0` | ESLint global definitions for Node and Jest |

---

## 3. Folder Structure

```text
backend/
├── src/
│   ├── config/
│   │   ├── db.js                       # MongoDB connection, in-memory server, replica-set transaction helper
│   │   └── env.js                      # Centralized dotenv environment configuration
│   ├── controllers/
│   │   ├── appointmentController.js    # Booking, walk-in, cancel, reschedule, status, schedules
│   │   ├── authController.js           # Register, login, profile read/update
│   │   ├── availabilityController.js   # Weekly availability upserts and leave exceptions
│   │   ├── departmentController.js     # Department CRUD (soft delete)
│   │   ├── doctorController.js         # Doctor CRUD, search, and slot endpoint
│   │   ├── prescriptionController.js   # Prescription creation, patient history, PDF streaming
│   │   └── reportController.js         # Admin analytics aggregations, patient lookup, notifications
│   ├── middleware/
│   │   ├── auth.js                     # JWT authenticate & role-based authorize middleware
│   │   ├── errorHandler.js             # Centralized error formatter (11000, ValidationError, CastError)
│   │   └── validate.js                 # Zod validation middleware
│   ├── models/
│   │   ├── Appointment.js              # Appointment schema + partial unique slot index
│   │   ├── Availability.js             # Weekly doctor schedule & breaks
│   │   ├── Department.js               # Clinical department schema
│   │   ├── Doctor.js                   # Doctor profile linked to User & Department
│   │   ├── LeaveException.js           # Full-day or partial date leaves
│   │   ├── Notification.js             # Email/notification audit log
│   │   ├── Prescription.js             # Diagnosis, vitals, medicines[], notes, follow-up
│   │   └── User.js                     # User accounts with bcrypt pre-save hook
│   ├── routes/
│   │   ├── appointmentRoutes.js
│   │   ├── authRoutes.js
│   │   ├── availabilityRoutes.js
│   │   ├── departmentRoutes.js
│   │   ├── doctorRoutes.js
│   │   ├── prescriptionRoutes.js
│   │   └── reportRoutes.js
│   ├── scripts/
│   │   └── seed.js                     # Idempotent database seeder
│   ├── services/
│   │   ├── emailService.js             # Nodemailer SMTP / jsonTransport wrapper
│   │   ├── notificationService.js      # Creates Notification record & sends email
│   │   ├── pdfService.js               # PDFKit prescription stream builder
│   │   ├── reminderService.js          # BullMQ worker or node-cron 24h/1h reminders
│   │   ├── slotService.js              # On-the-fly time slot generator
│   │   └── socketService.js            # Socket.IO room subscriptions & slot update emitter
│   ├── utils/
│   │   ├── errors.js                   # Operational AppError class
│   │   └── time.js                     # Date/time parsing, overlap checks, UTC scheduledAt builder
│   ├── app.js                          # Express app configuration & route mounting
│   └── server.js                       # HTTP server, DB bootstrap, Socket.IO, reminders, graceful shutdown
├── tests/
│   ├── auth.test.js                    # Registration, login, duplicate checks, RBAC tests
│   ├── booking.test.js                 # Slot generation, race-condition concurrency, cancel, reschedule, walk-in
│   ├── prescriptionsAndReports.test.js # Prescription privacy, PDF output, reminders, admin analytics
│   └── setup.js                        # Jest MongoMemoryServer lifecycle & index creation
├── Dockerfile
├── eslint.config.mjs
├── jest.config.js
├── package-lock.json
├── package.json
└── .env.example
```

---

## 4. Architecture & Request Flow

1. **Bootstrap (`src/server.js`)**:
   - Connects to MongoDB via `connectDB()` in `src/config/db.js`.
   - If running on `mongodb-memory-server` and `User` count is `0`, runs `seedDatabase()`.
   - Wraps the Express `app` in `http.createServer(app)`, initializes Socket.IO (`initSocket`), and starts the reminder scheduler (`startReminderScheduler`).
   - Registers `SIGINT` and `SIGTERM` handlers for graceful shutdown.

2. **Express Middleware Pipeline (`src/app.js`)**:
   - `helmet()` → `cors(...)` → `express.json({ limit: '1mb' })` → `mongoSanitize()` → `morgan('dev')` (development only) → `rateLimit` on `/api` (disabled when `NODE_ENV=test`).
   - Routes under `/api/auth`, `/api/departments`, `/api/doctors`, `/api/availability`, `/api/appointments`, `/api/prescriptions`, and `/api/reports`.
   - Unmatched routes pass an `AppError(..., 404)` to `errorHandler`.

3. **Route Handling**:
   ```text
   HTTP Request
     └─► Global Security/Sanitization Middleware (app.js)
           └─► Route Middleware: authenticate -> authorize(...roles) -> validate(zodSchema)
                 └─► Controller (business orchestration + optional Mongoose transaction)
                       ├─► Services (slotService, notificationService, reminderService, pdfService, socketService)
                       └─► Models (Mongoose queries / aggregations)
                             └─► JSON / PDF Response (or next(err) -> errorHandler.js)
   ```

4. **Real-Time Socket.IO Flow (`src/services/socketService.js`)**:
   - Clients emit `doctor:subscribe` with `{ doctorId, date }` to join room `slots:<doctorId>:<date>`, and `doctor:unsubscribe` to leave.
   - Booking, walk-in booking, cancellation, and rescheduling trigger `emitSlotUpdate(doctorId, date)`, emitting `slots:updated` to that room.

---

## 5. Core Features

- **Role-Based User Management**: Patient self-registration, JWT authentication, profile updates, and staff-managed doctor onboarding (automatically creating a default Mon–Fri `09:00–17:00` schedule with a `13:00–14:00` lunch break).
- **Department & Doctor Directory**: Filterable doctor search by keyword (`name`, `specialization`, `department`), `department` ID, or `specialization` regex, plus soft deactivation (`isActive: false`).
- **Dynamic Slot Generation**: Computes open slots from `Availability`, `Doctor.slotDuration`, `breaks`, `LeaveException` (`full-day` and `partial`), active `Appointment`s, and current UTC timestamp (`tzOffsetMinutes` aware).
- **Double-Booking Prevention**: Combines slot availability checks with a **unique partial index** on `Appointment` (`{ doctor: 1, date: 1, startTime: 1 }` where `status` is `booked`, `confirmed`, or `completed`) and optional MongoDB replica-set transactions. Cancelled slots are immediately freed for rebooking.
- **Cancellation & Rescheduling Policy**: Enforces `CANCELLATION_WINDOW_HOURS` (default `2` hours before `scheduledAt`) for patients while allowing `admin`, `receptionist`, or the assigned `doctor` to cancel anytime.
- **Receptionist Walk-In Desk**: Books `confirmed` appointments for existing patients or auto-creates a new `patient` record on the fly.
- **Digital Prescriptions & PDF Export**: Doctors create one prescription per non-cancelled/non-no-show appointment (auto-marking the appointment `completed`). Patients, the prescribing doctor, and admin/receptionist staff can retrieve JSON or stream a formatted A4 PDF via PDFKit.
- **Automated Reminders & Notifications**: Sends and logs email notifications (`booking_confirmation`, `cancellation`, `reschedule`, `prescription_ready`, `reminder_24h`, `reminder_1h`) via BullMQ (when `REDIS_URL` is configured) or `node-cron`.
- **Admin Operations & Analytics**: Aggregates total appointments, status breakdown, cancellation/no-show rates, appointments per day, per doctor, and per department.

---

## 6. Authentication & Role-Based Authorization

- **Token Mechanism**: `POST /api/auth/register` and `POST /api/auth/login` issue a JWT signed with `JWT_SECRET` (`{ sub: user._id, role: user.role }`, default expiry `7d`).
- **Middleware**:
  - `authenticate` (`src/middleware/auth.js`): Reads `Authorization: Bearer <token>`, verifies JWT, loads `User` from MongoDB, and rejects missing/inactive accounts with `401`.
  - `authorize(...allowedRoles)`: Verifies `req.user.role` is in `allowedRoles`, otherwise returns `403`.
- **Password Security**: `User` pre-save hook hashes passwords using `bcryptjs` with salt rounds `10`; `password` has `select: false` and is stripped in `toJSON()`.

### Role Permission Matrix

| Capability | `patient` | `doctor` | `receptionist` | `admin` |
| --- | --- | --- | --- | --- |
| Self-register (`POST /api/auth/register`) | Yes | No (returns `patient`) | No | No |
| View departments, doctors & open slots | Public | Public | Public | Public |
| Create / update departments & doctors | No | Update own doctor profile only | Yes | Yes |
| Deactivate departments & doctors (`DELETE`) | No | No | No | Yes |
| Manage own weekly schedule & leaves | No | Yes | Yes (any doctor) | Yes (any doctor) |
| Book online appointment (`POST /api/appointments`) | Yes | No | Yes | Yes |
| Book walk-in (`POST /api/appointments/walk-in`) | No | No | Yes | Yes |
| Cancel / reschedule appointment | Own (subject to window) | Cancel own visits | Any | Any |
| Update appointment status (`confirmed`/`completed`/`no-show`) | No | Own visits | Any | Any |
| Write prescription (`POST /api/prescriptions`) | No | Assigned doctor only | No | No |
| View patient medical history | Own (`/my`) | Any patient | Any patient | Any patient |
| View/download prescription PDF (`/:id`, `/:id/pdf`) | Own only | Prescribing doctor only | Yes | Yes |
| View admin analytics (`/api/reports/overview`) | No | No | Yes | Yes |

---

## 7. Database Models & Indexes

| Model (`src/models/`) | Key Fields | Indexes & Constraints |
| --- | --- | --- |
| `User` | `name`, `email`, `password`, `role` (`patient \| doctor \| admin \| receptionist`), `phone`, `dateOfBirth`, `gender`, `bloodGroup`, `address`, `isActive` | `email` unique; `password` hidden (`select: false`) |
| `Department` | `name`, `slug`, `description`, `icon`, `isActive` | `name` unique; `slug` unique |
| `Doctor` | `user` (ref `User`), `department` (ref `Department`), `specialization`, `qualification`, `experience`, `fee`, `slotDuration`, `roomNumber`, `bio`, `isActive` | `user` unique; `{ department: 1, isActive: 1 }`; `{ specialization: 1 }` |
| `Availability` | `doctor` (ref `Doctor`), `dayOfWeek` (`0..6`), `startTime`, `endTime`, `breaks[]` (`{ startTime, endTime }`), `isActive` | `{ doctor: 1, dayOfWeek: 1 }` unique |
| `LeaveException` | `doctor` (ref `Doctor`), `date` (`YYYY-MM-DD`), `type` (`full-day \| partial`), `startTime`, `endTime`, `reason` | `{ doctor: 1, date: 1 }` |
| `Appointment` | `patient` (ref `User`), `doctor` (ref `Doctor`), `date`, `startTime`, `endTime`, `scheduledAt` (UTC `Date`), `status` (`booked \| confirmed \| completed \| cancelled \| no-show`), `reason`, `isWalkIn`, `bookedBy`, `cancelledBy`, `cancelledAt`, `cancellationReason`, `rescheduledFrom`, `remindersSent` (`{ h24, h1 }`) | **Partial unique** `{ doctor: 1, date: 1, startTime: 1 }` where `status in ['booked', 'confirmed', 'completed']`; `{ patient: 1, scheduledAt: -1 }`; `{ doctor: 1, date: 1 }`; `{ status: 1, scheduledAt: 1 }` |
| `Prescription` | `appointment` (ref `Appointment`), `patient` (ref `User`), `doctor` (ref `Doctor`), `diagnosis`, `vitals` (`{ bloodPressure, temperature, pulse, weight }`), `medicines[]` (`name, dosage, frequency, duration, instructions`), `notes`, `followUpDate` | `appointment` unique; `medicines` requires ≥ 1 item; `{ patient: 1, createdAt: -1 }`; `{ doctor: 1, createdAt: -1 }` |
| `Notification` | `user` (ref `User`), `appointment` (ref `Appointment`), `type`, `channel` (`email \| sms \| in_app`), `recipient`, `subject`, `message`, `sentAt`, `status` (`pending \| sent \| failed`), `error` | `{ user: 1, createdAt: -1 }` |

---

## 8. API Documentation

Base URL (default): `http://localhost:5000/api` (or configured `PORT`).  
All error responses follow:
```json
{
  "success": false,
  "message": "Human-readable error message"
}
```

### Health Check

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Returns `{ success: true, status: "ok", timestamp }` |

---

### Auth (`/api/auth`)

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register a new `patient` account |
| `POST` | `/api/auth/login` | Public | Authenticate user and return JWT + optional `doctorProfile` |
| `GET` | `/api/auth/me` | Bearer JWT | Get authenticated user and `doctorProfile` (if doctor) |
| `PATCH` | `/api/auth/profile` | Bearer JWT | Update `name`, `phone`, `dateOfBirth`, `gender`, `bloodGroup`, `address` |

**Example — `POST /api/auth/register`**:
```json
// Request
{
  "name": "Jane Doe",
  "email": "jane@example.com",
  "password": "Password123!",
  "phone": "+1-555-0101",
  "gender": "female",
  "dateOfBirth": "1994-03-10"
}

// Response (201 Created)
{
  "success": true,
  "token": "<jwt>",
  "user": {
    "_id": "674...",
    "name": "Jane Doe",
    "email": "jane@example.com",
    "role": "patient",
    "phone": "+1-555-0101",
    "isActive": true
  }
}
```

---

### Departments (`/api/departments`)

| Method | Endpoint | Auth / Roles | Description |
| --- | --- | --- | --- |
| `GET` | `/api/departments` | Public | List active departments (pass `?includeInactive=true` for all) |
| `POST` | `/api/departments` | `admin`, `receptionist` | Create a new department (`name`, `description`, `icon`) |
| `PATCH` | `/api/departments/:id` | `admin`, `receptionist` | Update department fields or `isActive` |
| `DELETE` | `/api/departments/:id` | `admin` | Soft-deactivate department (`isActive: false`) |

---

### Doctors & Slots (`/api/doctors`)

| Method | Endpoint | Auth / Roles | Description |
| --- | --- | --- | --- |
| `GET` | `/api/doctors` | Public | List doctors (`?search=`, `?department=`, `?specialization=`, `?includeInactive=true`) |
| `GET` | `/api/doctors/:id` | Public | Get doctor profile + active weekly `availability` |
| `GET` | `/api/doctors/:id/slots` | Public | Generate slots for `?date=YYYY-MM-DD` (optional `&tzOffsetMinutes=`, `&includePast=true`) |
| `POST` | `/api/doctors` | `admin`, `receptionist` | Create doctor `User` + `Doctor` profile + default Mon–Fri schedule |
| `PATCH` | `/api/doctors/:id` | `admin`, `receptionist`, `doctor` (self) | Update doctor profile (`isActive` restricted to admin/receptionist) |
| `DELETE` | `/api/doctors/:id` | `admin` | Soft-deactivate doctor (`isActive: false`) |

**Example — `GET /api/doctors/:id/slots?date=2026-12-28&tzOffsetMinutes=0`**:
```json
{
  "success": true,
  "date": "2026-12-28",
  "dayOfWeek": 1,
  "slotDuration": 30,
  "isOnLeave": false,
  "slots": [
    {
      "startTime": "09:00",
      "endTime": "09:30",
      "scheduledAt": "2026-12-28T09:00:00.000Z",
      "status": "available"
    }
  ],
  "availableSlots": [
    {
      "startTime": "09:00",
      "endTime": "09:30",
      "scheduledAt": "2026-12-28T09:00:00.000Z",
      "status": "available"
    }
  ]
}
```

---

### Availability & Leaves (`/api/availability`)

| Method | Endpoint | Auth / Roles | Description |
| --- | --- | --- | --- |
| `GET` | `/api/availability/me` | `doctor` | Get own weekly schedule and leave exceptions |
| `PUT` | `/api/availability/me` | `doctor` | Upsert weekly schedule (`schedule[]`) |
| `GET` | `/api/availability/doctor/:doctorId` | Public | Get schedule and leaves for a specific doctor |
| `PUT` | `/api/availability/doctor/:doctorId` | `admin`, `receptionist` | Upsert weekly schedule for a doctor |
| `POST` | `/api/availability/leaves` | `doctor`, `admin`, `receptionist` | Add `full-day` or `partial` leave exception |
| `DELETE` | `/api/availability/leaves/:leaveId` | `doctor` (owner), `admin`, `receptionist` | Delete a leave exception |

**Example — `PUT /api/availability/me`**:
```json
{
  "schedule": [
    {
      "dayOfWeek": 1,
      "startTime": "09:00",
      "endTime": "17:00",
      "breaks": [{ "startTime": "13:00", "endTime": "14:00" }],
      "isActive": true
    }
  ]
}
```

---

### Appointments (`/api/appointments`)

| Method | Endpoint | Auth / Roles | Description |
| --- | --- | --- | --- |
| `POST` | `/api/appointments` | `patient`, `admin`, `receptionist` | Book an available slot (`doctorId`, `date`, `startTime`, `reason`, `tzOffsetMinutes`) |
| `POST` | `/api/appointments/walk-in` | `admin`, `receptionist` | Book confirmed walk-in using `patientId` or `patient: { name, email, phone }` |
| `GET` | `/api/appointments/my` | `patient` | List authenticated patient's appointments (with `prescription` summary if issued) |
| `GET` | `/api/appointments/doctor/schedule` | `doctor` | List doctor's schedule (`?date=`, `?from=`, `?to=`, `?status=`) |
| `GET` | `/api/appointments` | `admin`, `receptionist` | List up to 200 appointments (`?date=`, `?status=`, `?doctorId=`) |
| `PATCH` | `/api/appointments/:id/cancel` | Authenticated owner or staff | Cancel booking (enforces `CANCELLATION_WINDOW_HOURS` for patients) |
| `PATCH` | `/api/appointments/:id/reschedule` | `patient` (owner), `admin`, `receptionist` | Cancel old slot & book new slot (`date`, `startTime`, `reason`, `tzOffsetMinutes`) |
| `PATCH` | `/api/appointments/:id/status` | `doctor` (owner), `admin`, `receptionist` | Set status to `confirmed`, `completed`, or `no-show` |

**Example — `POST /api/appointments`**:
```json
// Request
{
  "doctorId": "674...",
  "date": "2026-12-28",
  "startTime": "10:00",
  "reason": "Routine cardiac checkup",
  "tzOffsetMinutes": 0
}

// Response (201 Created; returns 409 Conflict if concurrently booked)
{
  "success": true,
  "appointment": {
    "_id": "675...",
    "date": "2026-12-28",
    "startTime": "10:00",
    "endTime": "10:30",
    "status": "booked",
    "isWalkIn": false
  }
}
```

---

### Prescriptions & PDF (`/api/prescriptions`)

| Method | Endpoint | Auth / Roles | Description |
| --- | --- | --- | --- |
| `POST` | `/api/prescriptions` | `doctor` (assigned) | Issue prescription for appointment & auto-mark appointment `completed` |
| `GET` | `/api/prescriptions/my` | `patient` | List authenticated patient's prescriptions |
| `GET` | `/api/prescriptions/patient/:patientId` | `doctor`, `admin`, `receptionist` | View a patient's prescriptions & last 50 appointments |
| `GET` | `/api/prescriptions/:id` | Owning `patient`, prescribing `doctor`, `admin`, `receptionist` | Get single prescription JSON |
| `GET` | `/api/prescriptions/:id/pdf` | Owning `patient`, prescribing `doctor`, `admin`, `receptionist` | Stream generated PDF (`Content-Type: application/pdf`) |

**Example — `POST /api/prescriptions`**:
```json
{
  "appointmentId": "675...",
  "diagnosis": "Tension migraine",
  "vitals": {
    "bloodPressure": "118/76",
    "temperature": "98.4 F",
    "pulse": "68 bpm",
    "weight": "70 kg"
  },
  "medicines": [
    {
      "name": "Sumatriptan",
      "dosage": "50 mg",
      "frequency": "As needed at onset",
      "duration": "14 days",
      "instructions": "Take with water"
    }
  ],
  "notes": "Maintain hydration and regular sleep.",
  "followUpDate": "2027-01-10"
}
```

---

### Reports, Patients & Notifications (`/api/reports`)

| Method | Endpoint | Auth / Roles | Description |
| --- | --- | --- | --- |
| `GET` | `/api/reports/overview` | `admin`, `receptionist` | KPIs, `statusBreakdown`, `appointmentsPerDay` (`?days=14`, max 90), `appointmentsPerDoctor`, `appointmentsPerDepartment` |
| `GET` | `/api/reports/patients` | `admin`, `receptionist`, `doctor` | Search active patients (`?search=`, max 50) |
| `GET` | `/api/reports/notifications/my` | Bearer JWT | Latest 30 notifications for authenticated user |

---

## 9. Environment Variables

Configured in `src/config/env.js` and templated in `.env.example`:

| Variable | Default (`env.js`) | Description |
| --- | --- | --- |
| `PORT` | `5000` | HTTP server port |
| `NODE_ENV` | `development` | `development`, `production`, or `test` |
| `CLIENT_URL` | `http://localhost:5173` | Allowed frontend origin for CORS and Socket.IO |
| `MONGODB_URI` | `""` | MongoDB / Atlas connection string |
| `USE_IN_MEMORY_DB` | `false` (checked `=== 'true'`) | Forces `mongodb-memory-server` when `true` (also used if `MONGODB_URI` is empty) |
| `JWT_SECRET` | `dev-fallback-secret-change-in-prod` | Secret used to sign/verify JWT tokens (**must override in production**) |
| `JWT_EXPIRES_IN` | `7d` | JWT token expiration lifetime |
| `CANCELLATION_WINDOW_HOURS` | `2` | Minimum hours before `scheduledAt` that a patient can cancel or reschedule |
| `REDIS_URL` | `""` | Redis URL for BullMQ reminder queue; if omitted, uses `node-cron` |
| `SMTP_HOST` | `""` | SMTP server host; if omitted, Nodemailer uses `jsonTransport` |
| `SMTP_PORT` | `587` | SMTP server port |
| `SMTP_SECURE` | `false` (`=== 'true'`) | Enable TLS for SMTP |
| `SMTP_USER` | `""` | SMTP username |
| `SMTP_PASS` | `""` | SMTP password |
| `EMAIL_FROM` | `CarePulse Hospital <noreply@carepulse.local>` | Sender header for outgoing emails |

---

## 10. Installation & Setup

**Prerequisites**: Node.js 20+ (tested on Node `v22.20.0`), npm, and optionally MongoDB & Redis if not using in-memory dev mode.

```bash
cd backend
npm install
```

Create `.env` from `.env.example`:
```bash
cp .env.example .env
```
Update `CLIENT_URL` (e.g., `http://localhost:5173`) and `JWT_SECRET`. Note that if port `5000` is occupied on your machine, set `PORT=5001` (and match it in the frontend `.env` and `vite.config.js`).

---

## 11. Database Connection & Seed Data

- **Zero-config In-Memory MongoDB**: Leave `MONGODB_URI=` empty or set `USE_IN_MEMORY_DB=true`. On startup, `src/server.js` automatically runs `seedDatabase()` when `User.countDocuments() === 0`.
- **External MongoDB / Atlas**: Set `MONGODB_URI=mongodb+srv://...` and `USE_IN_MEMORY_DB=false`, then seed manually:
  ```bash
  npm run seed
  ```

### Seeded Demo Accounts (`src/scripts/seed.js`)

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@carepulse.local` | `Password123!` |
| Receptionist | `reception@carepulse.local` | `Password123!` |
| Patient | `patient@carepulse.local` | `Password123!` |
| Patient | `maya@carepulse.local` | `Password123!` |
| Doctor (Cardiology) | `elena.rostova@carepulse.local` | `Password123!` |
| Doctor (General Med) | `arjun.mehta@carepulse.local` | `Password123!` |
| Doctor (Pediatrics) | `sophia.chen@carepulse.local` | `Password123!` |
| Doctor (Orthopedics) | `marcus.thorne@carepulse.local` | `Password123!` |
| Doctor (Dermatology) | `nadia.mansoor@carepulse.local` | `Password123!` |
| Doctor (Neurology) | `david.kim@carepulse.local` | `Password123!` |

The seed script creates 6 departments, 6 doctors with Mon–Sat `09:00–17:00` schedules (`13:00–14:00` break), 6 sample appointments across statuses, and 1 sample prescription.

---

## 12. Available Scripts

Defined in `backend/package.json`:

| Command | Description |
| --- | --- |
| `npm run dev` | Starts `nodemon src/server.js` with auto-reload |
| `npm start` | Starts production server with `node src/server.js` |
| `npm run seed` | Connects to MongoDB and seeds initial data (skips if users exist) |
| `npm test` | Runs Jest integration tests (`cross-env NODE_ENV=test jest --runInBand --forceExit`) |
| `npm run lint` | Runs ESLint across `src` and `tests` |

---

## 13. Testing

Tests run with Jest + Supertest against an isolated `MongoMemoryServer` instance (`tests/setup.js`) that builds all Mongoose indexes before execution and clears collections between tests.

```bash
npm test
```

| Test Suite | Coverage |
| --- | --- |
| `tests/auth.test.js` | Patient registration, duplicate email `409`, JWT login, `/api/auth/me`, RBAC `403` enforcement |
| `tests/booking.test.js` | Slot generation excluding breaks & full-day leaves, 4-way concurrent booking race condition (`1 x 201`, `3 x 409`), notification logging, past-date rejection, reschedule, cancel + rebook, walk-in booking |
| `tests/prescriptionsAndReports.test.js` | Prescription creation & auto-complete, strict cross-patient `403` privacy check, PDF streaming (`%PDF-`), admin analytics overview, idempotent `processDueReminders` 24h reminder check |

---

## 14. Docker & Deployment

### Standalone Backend Container (`backend/Dockerfile`)

```bash
cd backend
docker build -t carepulse-backend .
docker run -p 5000:5000 --env-file .env carepulse-backend
```

> **Note**: `backend/Dockerfile` installs production dependencies via `npm ci --omit=dev` and exposes port `5000`. In production Docker deployments, configure an external or compose-managed `MONGODB_URI` (`USE_IN_MEMORY_DB=false`), as `mongodb-memory-server` is intended for local dev/testing.

### Full Stack via Root `docker-compose.yml`

From the repository root (`hospital-app/`):
```bash
docker compose up --build
```
This starts `mongo:7` (`27017`), `redis:7-alpine` (`6379`), `backend` (`5000`), and `frontend` (`3000` -> `80`).

### Production Deployment Checklist

- Set `NODE_ENV=production`, a strong `JWT_SECRET`, and `USE_IN_MEMORY_DB=false`.
- Use a MongoDB replica set (such as MongoDB Atlas) to enable multi-document transactions in `withOptionalTransaction` for rescheduling.
- Provide `REDIS_URL` (e.g., Upstash Redis) so reminders run via BullMQ delayed jobs instead of per-minute polling.
- Configure real SMTP credentials (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`).
- Set `CLIENT_URL` to your deployed frontend origin.

---

## 15. Security Considerations

### Implemented Protections
- Password hashing with `bcryptjs` (`10` salt rounds) and `select: false` on `User.password`.
- Security headers via `helmet()`.
- NoSQL operator sanitization via `express-mongo-sanitize`.
- Request payload size cap (`1mb`) and Zod schema validation on inputs.
- `/api` rate limiting (`500` requests per `15` minutes in non-test environments).
- Strict ownership and role verification on prescriptions, PDF downloads, appointment modifications, and schedules.

### Important Hardening Notes for Production
- `src/config/env.js` falls back to `'dev-fallback-secret-change-in-prod'` if `JWT_SECRET` is missing; fail fast on startup in production if `JWT_SECRET` is unset.
- `src/app.js` includes `http://localhost:5173` and `http://localhost:3000` in CORS `origin`; restrict origins to `env.clientUrl` when `NODE_ENV === 'production'`.
- `doctorController.js` (`listDoctors` `specialization` filter) and `reportController.js` (`listPatients` `search` filter) pass user input into `new RegExp(...)` without escaping regex metacharacters; escape input before constructing regexes.
- `doctorController.js` defaults newly created doctors' passwords to `'Doctor@123'` when `password` is omitted, and `createWalkInAppointment` uses `Math.random()` for placeholder passwords; generate cryptographically random passwords (`crypto.randomBytes`) and force a password reset flow.
- `GET /api/availability/doctor/:doctorId` is public and returns `LeaveException` records (including `reason`); consider projecting out `reason` for unauthenticated callers.

---

## 16. Future Improvements

- Escape regex metacharacters in search filters and enforce `JWT_SECRET` presence in production.
- Cancel or remove obsolete BullMQ delayed jobs when an appointment is cancelled or rescheduled (currently prevented from sending by status check in `sendAppointmentReminder`).
- Implement password reset / email verification tokens and refresh tokens or token revocation.
- Implement SMS / WhatsApp delivery providers for the `sms` channel defined in the `Notification` schema.
- Expose an authenticated doctor/patient profile update view in the frontend to pair with `PATCH /api/auth/profile`.
