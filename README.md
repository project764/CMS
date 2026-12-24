# CampusOne — College Management System (CMS)

Full-stack MERN College Management System built from `PRD_College_Management_System.md` with Bootstrap 5.3 (indigo/coral light & dark themes), role-based dashboards for **Admin, Teacher, Student, Parent, Librarian, and Accounts/Finance Officer**, online/offline fee payments with PDF receipts, and real-time library catalog & circulation.

---

## Quick Start (Local Demo Mode — Zero External DB Required)

1. **Install dependencies:**
   ```bash
   npm run install:all
   ```
2. **Start the backend with auto-seeded in-memory MongoDB:**
   ```bash
   npm run dev:memory
   ```
   *(Server starts on `http://localhost:5000` with all demo users, timetable, attendance, assignments, grades, fee invoices, and library books pre-seeded.)*
3. **Start the frontend (in a second terminal):**
   ```bash
   npm run dev:client
   ```
   *(Client starts on `http://localhost:5173` and proxies `/api` to `http://localhost:5000`.)*

---

## Using Persistent MongoDB / Docker Compose

```bash
docker compose up -d mongo
cp .env.example .env
npm run seed
npm run dev:server
npm run dev:client
```

---

## Demo Accounts (Password: `Password@123`)

| Role | Email | Highlights |
|---|---|---|
| **Student** | `student@campusone.edu` | Aarav Sharma (`CS24001`, CS-3A) — timetable, attendance, assignments, report card, fees, library |
| **Teacher** | `teacher@campusone.edu` | Prof. Rajesh Kulkarni — take attendance, announcements, grade assignments & exams |
| **Parent** | `parent@campusone.edu` | Vikram Sharma — linked to **2 children** (Aarav & Rohan) for child switcher + online fee checkout |
| **Librarian** | `librarian@campusone.edu` | Kavita Joshi — barcode issue/return desk, catalog + CSV import, overdue reports |
| **Accounts** | `accounts@campusone.edu` | Suresh Menon — fee structures, offline receipts, refunds, collection & reconciliation reports |
| **Admin** | `admin@campusone.edu` | Dr. Meera Nair — user CRUD, CSV import, parent linking, audit logs |

The login screen also includes **1-click quick sign-in buttons** for all 6 roles.

---

## Testing & Build Verification

```bash
# Backend API & integration tests (Vitest + Supertest + mongodb-memory-server)
npm --prefix server test

# Frontend UI tests (Vitest + React Testing Library)
npm --prefix client test

# Production client bundle
npm --prefix client run build
```
.