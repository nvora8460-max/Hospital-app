# CarePulse — Hospital Appointment Management System (Frontend)

Single-page React application for the **CarePulse Hospital Appointment Management System**, providing dedicated portals for **Patients**, **Doctors**, and **Admin / Receptionist** staff with real-time slot updates, digital prescription PDF downloads, and analytics visualizations.

---

## Table of Contents

- [1. Overview](#1-overview)
- [2. Technologies & Packages](#2-technologies--packages)
- [3. Folder Structure](#3-folder-structure)
- [4. Application Architecture](#4-application-architecture)
- [5. Frontend Features](#5-frontend-features)
- [6. Pages & Responsibilities](#6-pages--responsibilities)
- [7. Reusable Components](#7-reusable-components)
- [8. Authentication Context & Protected Routes](#8-authentication-context--protected-routes)
- [9. API Integration & Real-Time Communication](#9-api-integration--real-time-communication)
- [10. Environment Variables](#10-environment-variables)
- [11. Installation & Setup](#11-installation--setup)
- [12. Available Scripts](#12-available-scripts)
- [13. Production Build & Preview](#13-production-build--preview)
- [14. Docker & Deployment](#14-docker--deployment)
- [15. Security Considerations](#15-security-considerations)
- [16. Known Issues & Future Improvements](#16-known-issues--future-improvements)

---

## 1. Overview

The CarePulse frontend is a React 18 SPA built with Vite and Tailwind CSS. It connects to the CarePulse Express/MongoDB backend over REST (`axios`) and WebSockets (`socket.io-client`) to support:
- Public doctor discovery, department filtering, and interactive date/slot selection (`react-day-picker`).
- Patient booking, rescheduling, cancellation, notifications, and prescription PDF downloads.
- Doctor daily schedule management, visit status updates, patient history inspection, prescription authoring, and weekly availability/leave configuration.
- Admin/Receptionist operational analytics (`recharts`), walk-in appointment booking, and doctor/department administration.

---

## 2. Technologies & Packages

### Production Dependencies (`package.json`)

| Package | Version | Purpose |
| --- | --- | --- |
| `react` | `^18.3.1` | Core UI library |
| `react-dom` | `^18.3.1` | DOM rendering |
| `react-router-dom` | `^6.28.1` | Client-side routing and role-guarded routes |
| `axios` | `^1.7.9` | HTTP client with JWT request & error response interceptors |
| `react-hook-form` | `^7.54.2` | Form state management (`LoginPage`, `RegisterPage`) |
| `@hookform/resolvers` | `^3.10.0` | Connects Zod schemas to React Hook Form |
| `zod` | `^3.24.1` | Client-side form validation schemas |
| `react-day-picker` | `^9.5.1` | Interactive calendar date selector (`SlotPicker`) |
| `date-fns` | `^4.1.0` | Date formatting (`yyyy-MM-dd`, `MMM d, yyyy`) |
| `recharts` | `^2.15.1` | Line, bar, and pie analytics charts (`AdminDashboardPage`) |
| `socket.io-client` | `^4.8.1` | Live `slots:updated` subscription in `SlotPicker` |
| `lucide-react` | `^0.475.0` | Healthcare and UI iconography |

### Development Dependencies (`package.json`)

| Package | Version | Purpose |
| --- | --- | --- |
| `vite` | `^6.0.0` (resolved `v7.3.8` in lockfile) | Dev server, proxy, and production bundler |
| `@vitejs/plugin-react` | `^4.3.4` | React Fast Refresh and JSX transform |
| `tailwindcss` | `^3.4.17` | Utility-first CSS framework (`brand` teal color palette) |
| `postcss` | `^8.5.1` | PostCSS pipeline for Tailwind |
| `autoprefixer` | `^10.4.20` | CSS vendor prefixing |
| `eslint` | `^9.18.0` | Code linting (`eslint src`) |
| `eslint-plugin-react-hooks` | `^5.1.0` | Enforces Rules of Hooks & exhaustive-deps checks |
| `globals` | `^15.14.0` | Browser global definitions for ESLint |

---

## 3. Folder Structure

```text
frontend/
├── src/
│   ├── api/
│   │   └── client.js                   # Axios instance, JWT Bearer interceptor, error unwrapping
│   ├── components/
│   │   ├── Layout.jsx                  # Responsive navbar, role-based navigation links, footer
│   │   ├── ProtectedRoute.jsx          # Auth loading spinner & role-based route guard
│   │   ├── SlotPicker.jsx              # Calendar + time slot grid + Socket.IO live refresh
│   │   └── StatusBadge.jsx             # Status pill styling (booked, confirmed, completed, cancelled, no-show)
│   ├── context/
│   │   └── AuthContext.jsx             # Session state, login/register/logout, /auth/me bootstrap
│   ├── pages/
│   │   ├── AdminDashboardPage.jsx      # KPI cards, 4 Recharts charts, appointments management table
│   │   ├── AdminManagePage.jsx         # Doctors & Departments onboarding and active/inactive toggles
│   │   ├── DoctorAvailabilityPage.jsx  # Weekly consulting hours, breaks, and leave exceptions
│   │   ├── DoctorDetailPage.jsx        # Doctor profile, weekly hours summary, booking form
│   │   ├── DoctorSchedulePage.jsx      # Daily queue, status actions, patient history, Rx writer modal
│   │   ├── DoctorsPage.jsx             # Public hero search, department pills, doctor cards
│   │   ├── LoginPage.jsx               # Zod-validated login form + demo credential quick-fill
│   │   ├── MedicalHistoryPage.jsx      # Patient prescription history & authenticated PDF download
│   │   ├── MyAppointmentsPage.jsx      # Upcoming/past appointments, cancel, reschedule modal, notifications
│   │   ├── RegisterPage.jsx            # Patient registration form
│   │   └── WalkInDeskPage.jsx          # Receptionist/Admin walk-in booking for existing/new patients
│   ├── App.jsx                         # Route table & role mappings
│   ├── index.css                       # Tailwind directives & react-day-picker CSS variables
│   └── main.jsx                        # ReactDOM root wrapped in BrowserRouter & AuthProvider
├── Dockerfile                          # Multi-stage Node 22 build + Nginx Alpine runtime
├── eslint.config.js
├── index.html
├── nginx.conf                          # SPA fallback + /api and /socket.io reverse proxy
├── package-lock.json
├── package.json
├── postcss.config.js
├── tailwind.config.js
├── vite.config.js
└── .env.example
```

---

## 4. Application Architecture

1. **Entry Point (`src/main.jsx`)**: Mounts `<App />` inside `<BrowserRouter>` and `<AuthProvider>`.
2. **Routing & Shell (`src/App.jsx`, `src/components/Layout.jsx`)**:
   - `<Layout>` wraps all routes with a sticky top header, mobile drawer, role-aware navigation links, and footer.
   - Public routes (`/`, `/doctors/:id`, `/login`, `/register`) render directly; role-specific routes are wrapped in `<ProtectedRoute roles={[...]} />`.
   - Unknown routes fall back to `<Navigate to="/" replace />`.
3. **State Management**:
   - Global authentication state (`user`, `doctorProfile`, `loading`) lives in `AuthContext`.
   - Page-level data (doctors, slots, appointments, prescriptions, reports) is fetched via `api` inside React hooks (`useState`, `useEffect`, `useCallback`) with local loading, success feedback, and error banners.

---

## 5. Frontend Features

- **Doctor Discovery**: Real-time keyword search (`name`, `specialization`, `department`) and department pill filtering (`DoctorsPage`).
- **Interactive Slot Selection & Live Updates**: Calendar date picker paired with a time-slot grid that disables past/booked slots and refreshes automatically via Socket.IO when another user books or cancels a slot (`SlotPicker`).
- **Patient Appointment Lifecycle**: Book appointments with visit reason, view upcoming and past visits, cancel bookings, reschedule via modal `SlotPicker`, view recent notifications, and download PDF prescriptions (`MyAppointmentsPage`, `MedicalHistoryPage`).
- **Doctor Clinical Workspace**: Filter appointments by date (`Today` / `Show All`), confirm/complete/no-show visits, inspect a patient's historical prescriptions, author multi-medicine prescriptions with vitals and follow-up date, and manage weekly working hours, breaks, and leave exceptions (`DoctorSchedulePage`, `DoctorAvailabilityPage`).
- **Admin & Receptionist Operations**: View 30-day operational KPIs and 4 Recharts visualizations (daily trend line, department bar, doctor bar, status pie), manage appointment statuses, book confirmed walk-in visits for existing or brand-new patients, and onboard/toggle doctors and departments (`AdminDashboardPage`, `WalkInDeskPage`, `AdminManagePage`).

---

## 6. Pages & Responsibilities

| Page (`src/pages/`) | Route | Allowed Roles | Backend APIs Used |
| --- | --- | --- | --- |
| `DoctorsPage.jsx` | `/` | Public | `GET /departments`, `GET /doctors` |
| `DoctorDetailPage.jsx` | `/doctors/:id` | Public (booking requires `patient`) | `GET /doctors/:id`, `GET /doctors/:id/slots`, `POST /appointments` |
| `LoginPage.jsx` | `/login` | Public | `POST /auth/login` |
| `RegisterPage.jsx` | `/register` | Public | `POST /auth/register` |
| `MyAppointmentsPage.jsx` | `/my-appointments` | `patient` | `GET /appointments/my`, `GET /reports/notifications/my`, `PATCH /appointments/:id/cancel`, `PATCH /appointments/:id/reschedule`, `GET /prescriptions/:id/pdf` |
| `MedicalHistoryPage.jsx` | `/medical-history` | `patient` | `GET /prescriptions/my`, `GET /prescriptions/:id/pdf` |
| `DoctorSchedulePage.jsx` | `/doctor/schedule` | `doctor` | `GET /appointments/doctor/schedule`, `PATCH /appointments/:id/status`, `POST /prescriptions`, `GET /prescriptions/patient/:patientId` |
| `DoctorAvailabilityPage.jsx` | `/doctor/availability` | `doctor` | `GET /availability/me`, `PUT /availability/me`, `POST /availability/leaves`, `DELETE /availability/leaves/:leaveId` |
| `AdminDashboardPage.jsx` | `/admin/dashboard` | `admin`, `receptionist` | `GET /reports/overview?days=30`, `GET /appointments`, `PATCH /appointments/:id/status`, `PATCH /appointments/:id/cancel` |
| `WalkInDeskPage.jsx` | `/admin/walk-in` | `admin`, `receptionist` | `GET /doctors`, `GET /reports/patients`, `POST /appointments/walk-in` |
| `AdminManagePage.jsx` | `/admin/manage` | `admin`, `receptionist` | `GET /doctors?includeInactive=true`, `GET /departments?includeInactive=true`, `POST /doctors`, `PATCH /doctors/:id`, `POST /departments`, `PATCH /departments/:id` |

---

## 7. Reusable Components

| Component (`src/components/`) | Props & Responsibilities |
| --- | --- |
| `Layout.jsx` | Renders sticky navigation bar, responsive mobile menu, role-filtered `navItems`, user badge, sign-out button, and footer. |
| `ProtectedRoute.jsx` | Props: `roles`, `children`. Displays a loading spinner while verifying JWT, redirects unauthenticated users to `/login` (preserving `location`), and redirects unauthorized roles to `/`. |
| `SlotPicker.jsx` | Props: `doctorId`, `selectedDate`, `onDateChange`, `selectedSlot`, `onSlotSelect`. Renders `react-day-picker` (disabling past dates), fetches `/doctors/:id/slots` with browser `getTimezoneOffset()`, and subscribes to Socket.IO `slots:updated` events. |
| `StatusBadge.jsx` | Props: `status`. Renders color-coded status pills for `booked`, `confirmed`, `completed`, `cancelled`, and `no-show`. |

---

## 8. Authentication Context & Protected Routes

Managed in `src/context/AuthContext.jsx`:
- **Token Storage**: Persists the JWT in `localStorage` under `carepulse_token`.
- **Bootstrap**: On mount, `loadSession()` checks for `carepulse_token` and calls `GET /auth/me` to restore `user` and `doctorProfile`; invalid/expired tokens clear `localStorage`.
- **Methods Exposed via `useAuth()`**: `user`, `doctorProfile`, `loading`, `login(email, password)`, `register(payload)`, `logout()`, and `refreshUser()`.
- **Post-Login Redirects (`LoginPage.jsx`)**: Redirects to `location.state.from.pathname` if present, otherwise `/doctor/schedule` (`doctor`), `/admin/dashboard` (`admin` / `receptionist`), or `/my-appointments` (`patient`).

---

## 9. API Integration & Real-Time Communication

- **Axios Client (`src/api/client.js`)**:
  - Uses `import.meta.env.VITE_API_URL || '/api'` as `baseURL`.
  - Request interceptor injects `Authorization: Bearer <carepulse_token>`.
  - Response interceptor unwraps `error.response?.data?.message || error.message` into a standard `Error`.
- **Authenticated PDF Downloads**: `MyAppointmentsPage` and `MedicalHistoryPage` fetch `/prescriptions/:id/pdf` with `{ responseType: 'blob' }`, construct an object URL (`Blob` with `application/pdf`), trigger download via a temporary `<a>` tag, and revoke the object URL.
- **Vite Dev Proxy (`vite.config.js`)**: Proxies `/api` and `/socket.io` (WebSocket enabled) to `http://localhost:5001` during local development if relative URLs are used.
- **Socket.IO (`SlotPicker.jsx`)**: Connects to `import.meta.env.VITE_SOCKET_URL || window.location.origin`, emits `doctor:subscribe` (`{ doctorId, date }`), and re-fetches slots with a 3-second `"Live updated"` indicator when `slots:updated` arrives.

---

## 10. Environment Variables

Templated in `frontend/.env.example`:

| Variable | `.env.example` Value | Local `.env` Value | Description |
| --- | --- | --- | --- |
| `VITE_API_URL` | `http://localhost:5000/api` | `http://localhost:5001/api` | Base URL for Axios REST requests (defaults to `/api` if omitted) |
| `VITE_SOCKET_URL` | `http://localhost:5000` | `http://localhost:5001` | Base URL for Socket.IO connection (defaults to `window.location.origin` if omitted) |

> **Important**: Vite embeds `VITE_*` variables at **build time**. Ensure `VITE_API_URL` and `VITE_SOCKET_URL` match your running backend port locally, and omit/override them (e.g., `/api` and `""`) when building behind an Nginx reverse proxy.

---

## 11. Installation & Setup

**Prerequisites**: Node.js 20+ and npm, plus a running CarePulse backend server.

```bash
cd frontend
npm install
```

Create `.env` from `.env.example`:
```bash
cp .env.example .env
```
Ensure `VITE_API_URL` and `VITE_SOCKET_URL` point to your backend port (e.g., `http://localhost:5001/api` and `http://localhost:5001` if running the backend on `5001`).

---

## 12. Available Scripts

Defined in `frontend/package.json`:

| Command | Description |
| --- | --- |
| `npm run dev` | Starts Vite development server (default `http://localhost:5173`) |
| `npm run build` | Builds optimized production bundle into `dist/` |
| `npm run preview` | Serves the built `dist/` bundle locally via Vite preview |
| `npm run lint` | Runs ESLint across `src` |

---

## 13. Production Build & Preview

```bash
npm run build
npm run preview
```

`npm run build` outputs static assets to `frontend/dist/` (`index.html`, CSS bundle, and JS bundle).

---

## 14. Docker & Deployment

### Multi-Stage Dockerfile (`frontend/Dockerfile`)
1. **Build Stage**: Uses `node:22-alpine`, installs dependencies (`npm ci`), copies source files, and runs `npm run build`.
2. **Runtime Stage**: Copies `dist/` into `nginx:alpine` and applies `frontend/nginx.conf`, which serves the SPA (`try_files $uri $uri/ /index.html`) and proxies `/api/` and `/socket.io/` to `http://backend:5000`.

```bash
cd frontend
docker build -t carepulse-frontend .
docker run -p 3000:80 carepulse-frontend
```

### Deployment Notes
- **Docker Compose**: From the repository root, `docker compose up --build` exposes the frontend on `http://localhost:3000`. Note that if a local `frontend/.env` file exists with `VITE_API_URL=http://localhost:5001/api`, `COPY . .` in `frontend/Dockerfile` will bake that URL into the Docker bundle instead of using Nginx's `/api/` proxy unless `.env` is excluded (e.g., via `.dockerignore`) or overridden during build.
- **Static Hosting (Vercel / Netlify / Cloudflare Pages)**: Set `VITE_API_URL` and `VITE_SOCKET_URL` to your deployed backend HTTPS URL, configure SPA fallback rewrites (`/* -> /index.html`), and add the hosted origin to the backend `CLIENT_URL`.

---

## 15. Security Considerations

- **JWT Storage**: The session token is stored in `localStorage` (`carepulse_token`), which is accessible to JavaScript if an XSS vulnerability is introduced. React's default JSX escaping mitigates basic injection, and moving to `HttpOnly` cookies would harden token storage further.
- **Client-Side Route Guards**: `ProtectedRoute` enforces role-based UI access, while the backend enforces authoritative RBAC checks on every protected API endpoint.
- **Form Validation**: `LoginPage` and `RegisterPage` validate inputs client-side with Zod + React Hook Form; prescription, walk-in, and admin forms rely on HTML5 attributes (`required`, `type="email"`, `min={0}`) plus backend Zod validation.
- **Demo Credentials UI**: `LoginPage.jsx` includes quick-fill buttons with seeded passwords (`Password123!`) for convenience during evaluation; remove or gate behind `import.meta.env.DEV` before production deployment.

---

## 16. Known Issues & Future Improvements

Based on a review of the current frontend source files:

1. **Day-of-Week Mapping Bug (`DoctorAvailabilityPage.jsx` & `DoctorDetailPage.jsx`)**:
   - The backend stores `dayOfWeek` as `0..6` where `0 = Sunday` and `6 = Saturday` (`Date.prototype.getUTCDay()`).
   - `DoctorAvailabilityPage.jsx` defines `DAYS` with only 6 entries (`['Monday', ..., 'Saturday']`), causing Sunday to be missing, Monday–Friday to display shifted by 1 day (`dayOfWeek: 0` labels as `Monday`), and `dayOfWeek: 6` (Saturday) to be omitted.
   - `DoctorDetailPage.jsx` defines `DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']` (missing `'Sun'` at index `0`), causing seeded schedules (`1..6`) to shift by one day and `DAY_NAMES[6]` to render empty.
2. **Unimplemented Backend Endpoints in UI**:
   - `PATCH /api/auth/profile` has no patient/user profile editing page in the frontend.
   - `AdminManagePage.jsx` does not yet provide edit modals for existing doctors/departments or soft-delete (`DELETE`) actions.
3. **Docker Build-Time `.env` Leakage**: Add a `.dockerignore` excluding `.env` in `frontend/` so `frontend/Dockerfile` falls back to `/api` and `window.location.origin` behind `nginx.conf`.
4. **Bundle Code Splitting**: `vite build` generates a ~952 kB JS chunk (primarily due to `recharts`, `react-day-picker`, and `socket.io-client`); lazy-loading role portals with `React.lazy()` would reduce initial load size.
