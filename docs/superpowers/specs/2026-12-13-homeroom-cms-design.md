# Homeroom College Management System (CMS) — Design Spec

**Date:** 2026-12-13  
**Source PRD:** `PRD_College_Management_System.md` (v1.2)  
**Scope:** Full P0 + P1 feature set across all 6 roles with comprehensive local demo seed data and zero-friction local execution.

---

## 1. Intent & Goals
Build **Homeroom**, a MERN-stack College Management System replacing fragmented registers, spreadsheets, and notice boards with a single role-based web portal for **Admin, Teacher, Student, Parent, Librarian, and Accounts/Finance Officer** users.

### Goals
- Deliver every P0 and P1 requirement in the PRD across Auth, Academics (Timetable, Attendance, Announcements, Assignments, Grades/Report Cards), Messaging & Notifications, Fees & Payments, and Library Management.
- Enforce strict server-side RBAC and resource ownership (e.g., parents see only linked children; teachers edit only assigned classes/subjects; teachers have zero fee access; librarians have zero grade/fee access).
- Provide rich, realistic local demo data covering all 6 roles plus one-click role sign-in cards on the login screen for effortless local testing.
- Ensure online payments, signed webhooks, idempotency, refunds, PDF receipts, file uploads, and email alerts work end-to-end locally without requiring paid external credentials (via a built-in signed gateway simulator + local disk storage + optional SMTP).

### Non-Goals (from PRD v1)
- Storing raw card/bank/UPI credentials (PCI SAQ-A boundary via hosted/simulated checkout only).
- RFID kiosks, e-book hosting, inter-library loans, EMI/student loans, full ERP accounting/GST ledgers, live video LMS, native mobile apps, and multi-college tenancy.

---

## 2. Approaches Considered

1. **Separated React (Vite) SPA + Express REST API (`/client` + `/server`) — Chosen**
   - Matches PRD Section 5 (`React 18 + Vite + Bootstrap 5.3` client, `Node 20 + Express + Mongoose` server, `/api/v1` envelope).
   - Clean separation of concerns, straightforward Jest + Supertest API testing with `mongodb-memory-server`, and easy deployment via Docker Compose.
2. **Next.js Full-Stack Monolith**
   - Rejected because the PRD explicitly specifies Vite, React Router, and an independent Express API server.
3. **Strict P0-only MVP first**
   - Rejected per user selection of Option 1 (full P0 + P1 + local demo data).

---

## 3. Architecture & Directory Structure

```text
CMS/
├── client/                         # React 18 + Vite + Bootstrap 5.3 SPA
│   ├── index.html                  # Nunito + Figtree fonts, Homeroom title
│   └── src/
│       ├── api/                    # Axios client with JWT refresh interceptor + domain APIs
│       ├── components/             # AppLayout, Sidebar, Topbar, StatRing, Drawer, Toast, EmptyState, CheckoutModal
│       ├── context/                # AuthContext, ThemeContext (light/dark persisted)
│       ├── pages/
│       │   ├── auth/               # Login (with 6-role demo quick-login), ForgotPassword, ResetPassword, ForceChangePassword
│       │   ├── teacher/            # Home, Attendance, Announcements, Assignments, Grades, Timetable, Messages, Library
│       │   ├── student/            # Home, Attendance, Announcements, Assignments, Grades, Timetable, Messages, Fees, Library, MyLibrary, Profile
│       │   ├── parent/             # Home (child switcher), Grades, Attendance, Announcements, Assignments, Fees, Library, Messages
│       │   ├── admin/              # Console (Users+CSV, Academics, Timetable, Settings, Announcements)
│       │   ├── accounts/           # Console (Structures, Invoices, Offline Payment, Refunds/Waivers, Reports/Reconciliation)
│       │   └── librarian/          # Desk (Issue/Return), Catalog & Copies (+CSV import), Overdue & Reports, Settings
│       ├── routes/                 # ProtectedRoute, RoleRedirect
│       └── styles/                 # Homeroom tokens (indigo #4F46E5, coral #F97360, light/dark themes)
├── server/                         # Node.js + Express + Mongoose API
│   └── src/
│       ├── config/                 # env, db, logger (pino)
│       ├── middleware/             # auth (JWT), rbac, validate (Zod), upload (Multer), errorHandler, requestId
│       ├── models/                 # All Mongoose schemas + indexes
│       ├── services/               # attendance, grades, fees, paymentGateway, receiptPdf, library, notifications, seed
│       ├── controllers/            # Thin HTTP controllers
│       ├── routes/                 # /api/v1/* routers + /health
│       ├── jobs/                   # Pending payment reconciliation & reminder helper
│       └── utils/                  # apiResponse, jwt, csv, auditLog
├── docker-compose.yml              # MongoDB 7 + server + client
├── package.json                    # Root convenience scripts (install:all, dev, dev:memory, seed, test)
└── README.md
```

---

## 4. Key Technical Decisions & Defaults (PRD Open Questions)

| Area | Decision |
|---|---|
| **Local Database** | Supports standard `MONGO_URI` (Docker/local Mongo) **and** a zero-dependency `USE_IN_MEMORY_DB=true` dev mode (`mongodb-memory-server` auto-seeded on boot) so local runs never fail if `mongod` isn't installed. |
| **Attendance** | Per-period/lesson linked to `TimetableEntry`; defaults to "Present" with 1-tap toggle; teacher edit window = 24 hours (Admin can override anytime). Threshold = 75% (configurable). |
| **Grading Scale** | Percentage + Letter Grade (`A+` ≥90, `A` ≥80, `B+` ≥70, `B` ≥60, `C` ≥50, `D` ≥40, `F` <40) configurable in `CollegeSettings`. Every grade edit creates an `AuditLog` entry. |
| **Payments** | Supports Razorpay keys when provided **and** a built-in HMAC-SHA256 signed gateway simulator (`PAYMENT_GATEWAY=simulator`) so checkout, server-side amount calculation, idempotency keys, webhook verification, pending reconciliation, refunds, and `pdfkit` PDF receipts all run locally end-to-end. |
| **File Storage & Email** | Local `/server/uploads` disk storage (10 MB limit, PDF/DOCX/ZIP/image allowlist) when S3 env vars are blank; Nodemailer SMTP when configured, with in-app notifications always persisted. |
| **Library Defaults** | Loan period 14 days, max 3 books/student, 1 renewal (if not overdue and no waiting reservation), ₹2/day fine (capped at ₹200), 48h reservation hold, block issue if unpaid library fines > ₹100 or overdue loans exist. |

---

## 5. Demo Seed Data Specification
Running `npm run seed` (idempotent reset/seed for demo) or starting `dev:memory` populates:
- **Departments:** Computer Science (`CS`), Electronics (`EC`)
- **Classes:** `CS-3A` (B.Tech CS Sem 3 Sec A), `CS-5A` (B.Tech CS Sem 5 Sec A)
- **Subjects:** Data Structures (`CS301`), Operating Systems (`CS302`), Database Systems (`CS303`), Computer Networks (`CS501`), Digital Logic (`EC301`)
- **6 Role Accounts** (password for all demo accounts: `Password@123`):
  1. **Admin:** `admin@homeroom.edu` (Dr. Meera Nair)
  2. **Teachers:** `teacher@homeroom.edu` (Prof. Rajesh Kulkarni — teaches CS301, CS302 in CS-3A & CS501 in CS-5A) and `teacher2@homeroom.edu` (Prof. Ananya Rao — teaches CS303)
  3. **Students:** `student@homeroom.edu` (Aarav Sharma, Roll `CS24001`, CS-3A), `student2@homeroom.edu` (Diya Patel, Roll `CS24002`, CS-3A — below 75% attendance warning demo), `student3@homeroom.edu` (Rohan Verma, Roll `CS23010`, CS-5A)
  4. **Parent:** `parent@homeroom.edu` (Vikram Sharma — linked to **two** children: Aarav Sharma & Rohan Verma, demonstrating the child switcher)
  5. **Librarian:** `librarian@homeroom.edu` (Kavita Joshi)
  6. **Accounts Officer:** `accounts@homeroom.edu` (Suresh Menon)
- **Rich Operational Data:** Weekly timetable for today & week, 14 days of attendance sessions, 4 announcements (pinned/urgent/normal), 4 assignments (to-do, submitted, graded with rubric), term grades & report cards, fee categories & structures, unpaid/partial/paid/overdue invoices + sample payment with PDF receipt, 10 library books across 25+ barcoded copies (available, issued, overdue, reference-only, reserved), message threads, and unread notifications.

---

## 6. Verification Strategy
- **Backend (`server/`):** Jest + Supertest against `mongodb-memory-server` covering Auth/Lockout/RBAC, Parent-Child 403 isolation, Attendance 24h edit window & absent alert, Assignment submission & grading, Grade audit logging, Payment order server-amount computation, idempotency, signed webhook verification, PDF receipt generation, refunds, and Library real-time availability, issue limits, return fines -> invoice creation, and reservation queue auto-hold.
- **Frontend (`client/`):** Vitest + React Testing Library verifying Login & role navigation, Teacher attendance flow, Student library availability badge rendering, and Parent child-switcher & fee checkout UI, plus `vite build` production bundle verification.
- **Runtime Verification:** Boot API + client locally against seeded in-memory MongoDB and verify end-to-end health, auth, dashboard APIs, PDF receipt download, and UI rendering.
