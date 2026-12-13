# Homeroom College Management System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the full P0 + P1 Homeroom College Management System (MERN + Bootstrap 5.3) with all 6 roles, comprehensive tests, and pre-seeded local demo data.

**Architecture:** Separated `server/` (Express + Mongoose + Zod + JWT + `pdfkit`) and `client/` (React 18 + Vite + Bootstrap 5.3 + TanStack Query + React Router) under `/api/v1` with standard `{ success, data, message, meta }` envelopes, RBAC + ownership guards, signed gateway simulator + Razorpay support, and `USE_IN_MEMORY_DB=true` local demo mode alongside Docker Compose.

**Tech Stack:** Node.js 20+, Express 4, Mongoose 8, Zod, bcryptjs, jsonwebtoken, pdfkit, multer, nodemailer, pino, Jest, Supertest, mongodb-memory-server; React 18, Vite, Bootstrap 5.3, Axios, TanStack Query, React Router 6, React Hook Form, Vitest, React Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-13-homeroom-cms-design.md`

## Global Constraints
- REST base path `/api/v1` (except `/health`); envelope `{ success: true, data, message, meta }` and error `{ success: false, error: { code, message } }`.
- JWT access 15m + refresh 7d in `httpOnly` cookie; bcrypt cost ≥ 12; 5 failed logins -> 15 min lockout; logout invalidates refresh token.
- Strict server-side RBAC + resource ownership checks: Parent accessing unlinked student -> `403 FORBIDDEN`; Teachers have zero fee access; Librarians have zero academic/fee access.
- Server-side payment amount computation (never trust client amounts); unique `idempotencyKey`; HMAC-SHA256 webhook verification; never store card/CVV/UPI PINs; `AuditLog` for grade edits, attendance overrides, waivers, refunds, catalog edits.
- Real-time library availability derived from `BookCopy` statuses; 10 MB upload limit; Bootstrap 5.3 indigo/coral theme with Nunito + Figtree and light/dark persistence.

## Review Focus
1. **Unlinked parent IDOR:** A parent querying `/attendance/student/:id`, `/grades/student/:id`, `/fees/invoices?student=`, or `/library/students/:id` for an unlinked student must receive `403`.
2. **Duplicate / tampered payment webhooks:** Replaying `/payments/webhook` with the same `eventId` or submitting a tampered order amount/signature must not double-mark invoices paid or trust client totals.
3. **Attendance 24h edit lock & duplicate session:** A teacher submitting twice for `(class, subject, date, period)` or editing past 24h without Admin role must be rejected (`409` / `403`).
4. **Library issue blocking & reservation handoff:** Issuing a book to a student with unpaid library fines > threshold or overdue books must fail (`400`); returning a reserved book must set the copy to `reserved` (`holdUntil` +48h) instead of `available`.
5. **Account lockout & forced password change:** 5 consecutive invalid logins lock the account for 15 minutes (`423`), and Admin-created accounts with `mustChangePassword` flag prompt password update cleanly.

---

### Task 1: Repository, Root Scripts, Docker Compose & Server Core Config
**Files:**
- Create: `package.json`, `docker-compose.yml`, `.gitignore`, `.env.example`, `README.md`
- Create: `server/package.json`, `server/src/config/env.js`, `server/src/config/db.js`, `server/src/config/logger.js`, `server/src/utils/apiResponse.js`, `server/src/middleware/errorHandler.js`, `server/src/middleware/requestId.js`, `server/src/app.js`, `server/src/server.js`
- Test: `server/tests/health.test.js`
**Interfaces:**
- Produces: `createApp()`, `connectDb()`, `disconnectDb()`, `ok(res, data, message, meta, status)`, `fail(res, status, code, message)`, `AppError`
- [ ] Write `server/tests/health.test.js` asserting `GET /health` returns `200 { success: true, data: { status: 'ok' } }` and unknown route returns `404 { success: false, error: { code: 'NOT_FOUND' } }`.
- [ ] Run Jest to verify RED.
- [ ] Implement server scaffolding, config, logger, response helpers, error handler, and `/health` route.
- [ ] Run Jest to verify GREEN.

### Task 2: Mongoose Models & Indexes
**Files:**
- Create: `server/src/models/User.js`, `Academic.js` (`Department`, `Class`, `Subject`, `CourseAssignment`, `TimetableEntry`, `CollegeSettings`), `Profiles.js` (`Student`, `Teacher`, `Parent`), `Classroom.js` (`AttendanceSession`, `Announcement`, `Assignment`, `Submission`, `Grade`, `TermResult`), `Communication.js` (`Message`, `Notification`, `AuditLog`), `Finance.js` (`FeeCategory`, `FeeStructure`, `Concession`, `FeeInvoice`, `Payment`, `Receipt`, `Refund`, `WebhookEvent`), `Library.js` (`Book`, `BookCopy`, `BookLoan`, `BookReservation`, `LibrarySettings`, `WishlistItem`, `BookRequest`), `index.js`
- Test: `server/tests/models.test.js`
**Interfaces:**
- Consumes: `db.js`
- Produces: All Mongoose models with unique/text/compound indexes per PRD Section 6.
- [ ] Write `server/tests/models.test.js` verifying unique constraints (`User.email`, `Student.rollNo`, `AttendanceSession` `(class, subject, date, period)`, `Submission` `(assignment, student)`, `Payment.idempotencyKey`, `BookCopy.barcode`) and `Book` text index search.
- [ ] Run Jest to verify RED.
- [ ] Implement all models and indexes.
- [ ] Run Jest to verify GREEN.

### Task 3: Auth, JWT Refresh, Lockout, RBAC & Ownership Guards
**Files:**
- Create: `server/src/utils/jwt.js`, `server/src/middleware/auth.js`, `server/src/middleware/rbac.js`, `server/src/middleware/validate.js`, `server/src/controllers/authController.js`, `server/src/routes/authRoutes.js`
- Test: `server/tests/auth.test.js`
**Interfaces:**
- Consumes: `User`, `Profiles`, `apiResponse`
- Produces: `requireAuth`, `requireRole(...roles)`, `assertStudentAccess(req, studentId)`, `signAccessToken`, `signRefreshToken`
- [ ] Write failing tests for login, refresh rotation, logout invalidation, 5-attempt 15m lockout (`423`), forgot/reset password (30m expiry), forced password change, and `requireRole`.
- [ ] Run Jest to verify RED.
- [ ] Implement auth utilities, middlewares, controller, and routes; wire into `app.js`.
- [ ] Run Jest to verify GREEN.

### Task 4: Admin Setup, Academic CRUD, CSV Import & Audit Utilities
**Files:**
- Create: `server/src/utils/auditLog.js`, `server/src/utils/csv.js`, `server/src/controllers/adminController.js`, `server/src/routes/adminRoutes.js`, `server/src/routes/timetableRoutes.js`
- Test: `server/tests/admin.test.js`
**Interfaces:**
- Consumes: `requireAuth`, `requireRole`, `Academic`, `Profiles`, `User`, `AuditLog`
- Produces: `recordAudit(...)`, `/api/v1/admin/*`, `/api/v1/timetable`
- [ ] Write failing tests for Admin user CRUD (with `mustChangePassword: true`), CSV bulk user import, department/class/subject/course-assignment/timetable CRUD, parent-student linking, and non-admin `403`.
- [ ] Run Jest to verify RED.
- [ ] Implement `auditLog`, `csv`, admin controller/routes, and timetable read route.
- [ ] Run Jest to verify GREEN.

### Task 5: Attendance, Announcements, Assignments, Grades & Report Cards
**Files:**
- Create: `server/src/services/notificationService.js`, `server/src/services/classroomService.js`, `server/src/middleware/upload.js`, `server/src/controllers/attendanceController.js`, `announcementController.js`, `assignmentController.js`, `gradeController.js`, `dashboardController.js`, plus routes for each
- Test: `server/tests/academics.test.js`
**Interfaces:**
- Consumes: `AttendanceSession`, `Announcement`, `Assignment`, `Submission`, `Grade`, `TermResult`, `Notification`, `assertStudentAccess`, `recordAudit`
- Produces: `/api/v1/attendance/*`, `/api/v1/announcements/*`, `/api/v1/assignments/*`, `/api/v1/submissions/*`, `/api/v1/grades/*`, `/api/v1/report-card/*`, `/api/v1/dashboard/*`
- [ ] Write failing tests for attendance roster/submit/duplicate conflict/24h edit window/absent parent alert/CSV export, announcements audience filtering, assignment submission/late flag/grading, grade audit logging, report card + unlinked parent `403`.
- [ ] Run Jest to verify RED.
- [ ] Implement services, multer upload (10 MB limit), controllers, and routes.
- [ ] Run Jest to verify GREEN.

### Task 6: Messaging, Notifications & Parent Summary APIs
**Files:**
- Create: `server/src/controllers/communicationController.js`, `server/src/controllers/parentController.js`, `server/src/routes/communicationRoutes.js`, `server/src/routes/parentRoutes.js`
- Test: `server/tests/communication.test.js`
**Interfaces:**
- Consumes: `Message`, `Notification`, `Parent`, `Student`, `assertStudentAccess`
- Produces: `/api/v1/messages/*`, `/api/v1/notifications/*`, `/api/v1/parent/*`
- [ ] Write failing tests for student/parent messaging teachers, thread read receipts, unread notifications, and parent child-switcher summary (with `403` on unlinked child).
- [ ] Run Jest to verify RED.
- [ ] Implement controllers and routes.
- [ ] Run Jest to verify GREEN.

### Task 7: Fees, Payment Gateway Simulator/Razorpay, Webhooks, PDF Receipts, Refunds & Reports
**Files:**
- Create: `server/src/services/feeService.js`, `server/src/services/paymentGatewayService.js`, `server/src/services/receiptPdfService.js`, `server/src/jobs/reconcilePayments.js`, `server/src/controllers/feeController.js`, `server/src/controllers/paymentController.js`, `server/src/routes/feeRoutes.js`, `server/src/routes/paymentRoutes.js`, `server/src/routes/reportRoutes.js`
- Test: `server/tests/payments.test.js`
**Interfaces:**
- Consumes: `Finance`, `Profiles`, `Notification`, `recordAudit`, `assertStudentAccess`
- Produces: `createLibraryFineInvoice(studentId, amount, title, actorId)`, `/api/v1/fees/*`, `/api/v1/payments/*`, `/api/v1/reports/fees/*`
- [ ] Write failing tests for fee structures, bulk invoice generation with concessions, server-side order amount computation (rejecting client-supplied totals), idempotency key reuse, HMAC-signed webhook verification & duplicate event idempotency, PDF receipt generation, offline payment, refund/waiver audit logging, teacher `403` on fees, and collection/defaulter/reconciliation CSV reports.
- [ ] Run Jest to verify RED.
- [ ] Implement services, PDF generator (`pdfkit`), reconciliation helper, controllers, and routes.
- [ ] Run Jest to verify GREEN.

### Task 8: Library Catalog, Real-Time Availability, Circulation, Reservations, Fines & Reports
**Files:**
- Create: `server/src/services/libraryService.js`, `server/src/controllers/libraryController.js`, `server/src/routes/libraryRoutes.js`
- Test: `server/tests/library.test.js`
**Interfaces:**
- Consumes: `Library`, `createLibraryFineInvoice`, `notificationService`, `recordAudit`, `assertStudentAccess`
- Produces: `/api/v1/library/*`
- [ ] Write failing tests for catalog search & real-time `availableCopies`/`expectedReturnDate`, copy status lifecycle, issue limit & unpaid-fine blocking, return fine -> `FeeInvoice` creation, reservation FIFO queue auto-hold on return, renewal rules (1x, blocked if reserved/overdue), wishlist, faculty recommendations, CSV bulk import, and CSV reports.
- [ ] Run Jest to verify RED.
- [ ] Implement `libraryService`, controller, and routes.
- [ ] Run Jest to verify GREEN.

### Task 9: Comprehensive Demo Seed Module & Auto-Seeded In-Memory Dev Runner
**Files:**
- Create: `server/src/seed/demoData.js`, `server/src/seed/runSeed.js`
- Modify: `server/src/server.js`, `server/package.json`, `package.json`
- Test: `server/tests/seed.test.js`
**Interfaces:**
- Consumes: All models + `bcrypt` + `receiptPdfService`
- Produces: `seedDemoData(options)` (idempotent), `npm run seed`
- [ ] Write failing test verifying `seedDemoData()` populates all 6 roles, classes, timetable, attendance, announcements, assignments, grades, invoices/payments, library books/copies/loans/reservations, messages, and notifications, and is idempotent when re-run.
- [ ] Run Jest to verify RED.
- [ ] Implement rich, realistic `demoData.js` and `runSeed.js`, plus `USE_IN_MEMORY_DB=true` auto-seed boot in `server.js`.
- [ ] Run full backend Jest test suite and verify all pass.

### Task 10: Client Foundation, Homeroom Theme (Bootstrap 5.3 Light/Dark), Auth & Role Shell
**Files:**
- Create: `client/package.json`, `client/vite.config.js`, `client/index.html`, `client/src/styles/homeroom.css`, `client/src/api/client.js`, `client/src/api/services.js`, `client/src/context/AuthContext.jsx`, `client/src/context/ThemeContext.jsx`, `client/src/components/AppLayout.jsx`, `client/src/components/CommonUI.jsx`, `client/src/routes/ProtectedRoute.jsx`, `client/src/pages/auth/LoginPage.jsx`, `client/src/pages/auth/ResetPages.jsx`, `client/src/App.jsx`, `client/src/main.jsx`
- Test: `client/src/tests/LoginAndShell.test.jsx`
**Interfaces:**
- Consumes: `/api/v1/auth/*`, `/api/v1/notifications/*`
- Produces: Role-based navigation shell, theme toggle, Axios refresh interceptor, 6-role demo quick-login panel.
- [ ] Write Vitest test verifying login form, 6 demo quick-login buttons, and role-based sidebar rendering.
- [ ] Run Vitest to verify RED.
- [ ] Implement client core, Homeroom CSS tokens, contexts, layout, auth pages, and routing.
- [ ] Run Vitest to verify GREEN.

### Task 11: Teacher, Student & Parent Academic Pages
**Files:**
- Create: `client/src/pages/teacher/TeacherHome.jsx`, `TeacherAttendance.jsx`, `TeacherAnnouncements.jsx`, `TeacherAssignments.jsx`, `TeacherGrades.jsx`
- Create: `client/src/pages/student/StudentHome.jsx`, `StudentAttendance.jsx`, `StudentAnnouncements.jsx`, `StudentAssignments.jsx`, `StudentGrades.jsx`, `StudentProfile.jsx`
- Create: `client/src/pages/parent/ParentHome.jsx`, `ParentAcademics.jsx`
- Create: `client/src/pages/shared/TimetablePage.jsx`, `MessagesPage.jsx`
- Test: `client/src/tests/AcademicsUI.test.jsx`
**Interfaces:**
- Consumes: `api/services.js`, `CommonUI.jsx`
- Produces: Full Teacher, Student, and Parent academic workflows (attendance marking, assignment drawer + file drop, SVG grade trend chart, child switcher, timetable day/week + now line, two-pane inbox).
- [ ] Write Vitest test covering Teacher attendance marking defaults and Parent child switcher rendering.
- [ ] Run Vitest to verify RED.
- [ ] Implement all academic and messaging pages.
- [ ] Run Vitest to verify GREEN.

### Task 12: Fees & Payments UI, Accounts Console, Library Search/MyLibrary, Librarian & Admin Consoles
**Files:**
- Create: `client/src/pages/shared/FeesPage.jsx`, `client/src/components/CheckoutModal.jsx`, `client/src/pages/accounts/AccountsConsole.jsx`
- Create: `client/src/pages/library/LibraryCatalogPage.jsx`, `client/src/pages/library/BookDetailPage.jsx`, `client/src/pages/library/MyLibraryPage.jsx`, `client/src/pages/librarian/LibrarianConsole.jsx`
- Create: `client/src/pages/admin/AdminConsole.jsx`
- Modify: `client/src/App.jsx`
- Test: `client/src/tests/FeesAndLibraryUI.test.jsx`
**Interfaces:**
- Consumes: `api/services.js`, `CommonUI.jsx`
- Produces: Complete Fees checkout + receipt download, Accounts console, Library catalog with real-time availability badges, Book detail + Reserve, My Library, Librarian issue/return desk + CSV import, Admin console.
- [ ] Write Vitest test verifying Library availability badges (`Available: X of Y copies`, `All copies issued`) and Fees invoice selection + checkout modal.
- [ ] Run Vitest to verify RED.
- [ ] Implement all remaining pages and wire all routes in `App.jsx`.
- [ ] Run Vitest + `vite build` to verify GREEN.

### Task 13: End-to-End Integration, Local Runtime Smoke Check & Final Review
**Files:**
- Modify: `README.md` (exact run instructions, demo credentials, API overview)
- [ ] Run full backend test suite (`npm --prefix server test`) and full frontend test suite + production build (`npm --prefix client test && npm --prefix client run build`).
- [ ] Boot backend (`USE_IN_MEMORY_DB=true`) and verify live HTTP requests (`/health`, login as each role, fetch dashboard, create payment order + simulate webhook + fetch PDF receipt, search library + issue/return copy).
- [ ] Perform final code review pass against Review Focus items and verify clean git status.
