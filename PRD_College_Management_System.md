# Product Requirements Document (PRD)

## College Management System (CMS) — "Homeroom"

| | |
|---|---|
| **Version** | 1.2 (Draft): adds fee payments and library |
| **Date** | December 7, 2026 |
| **Stack** | MERN (MongoDB, Express.js, React, Node.js) |
| **UI Base** | Homeroom Bootstrap 5.3 template (indigo/coral theme, light and dark mode) |
| **Roles** | Teacher, Student, Parent, plus Admin, Accounts/Finance staff (fees) and Librarian (library) |

---

## 1. Overview

### 1.1 Problem Statement
Colleges often run attendance, announcements, grades and parent communication through separate tools: paper registers, WhatsApp groups, spreadsheets and notice boards. This causes delays, lost information, and parents who only learn about problems at the end of a term.

### 1.2 Product Vision
A single web portal where **teachers** manage classroom activity (attendance, announcements, assignments, grades), **students** see everything relevant to them in one dashboard, and **parents** get read-only visibility into their child's attendance, grades and college announcements.

### 1.3 Goals
- Replace paper attendance with a fast digital flow (a full class marked in under 60 seconds).
- Give students a single source of truth for timetable, assignments, grades and announcements.
- Give parents transparent, near real-time visibility into academic progress.
- Provide secure, role-based access so each user sees only what they are permitted to see.
- Let students check, in seconds, whether a book is available in the college library, which shelf it is on and when it is due back, without visiting the library.
- Let parents and students pay tuition fees and other college dues online, with instant receipts, and give the accounts office real-time reconciliation.

### 1.4 Non-Goals (v1)
- Building our own payment processing: all card/UPI/netbanking handling is delegated to a PCI-DSS compliant gateway; the CMS never stores card or bank details.
- RFID/self-checkout kiosks, e-book or digital content hosting, and inter-library loans.
- Student loans, EMI financing and international card payments.
- Full accounting/ERP features (payroll, ledgers, GST filing); the CMS exports data for the college's accounting software instead.
- Video classes / LMS content hosting.
- Mobile native apps (the web app is responsive instead).
- Complex admissions, hostel, library or transport modules.
- Examination hall-ticket and result-publishing workflows beyond grade entry.

---

## 2. Users and Personas

| Persona | Description | Primary needs |
|---|---|---|
| **Teacher** | Faculty member teaching one or more subjects across one or more classes/sections | Mark attendance, post announcements, create assignments, grade submissions, message students/parents |
| **Student** | Enrolled student in a course/semester/section | View timetable, attendance, assignments, grades, announcements, messages; submit work |
| **Parent / Guardian** | Linked to one or more students | Monitor child's grades, attendance, announcements; message teachers |
| **Admin** | College staff who set up the system | Create users, courses, classes, subjects, timetable; link parents to students |
| **Librarian** | College library staff | Maintain the book catalog, issue and return books, manage reservations, track overdue books and fines |
| **Accounts / Finance Officer** | College accounts office staff | Define fee structures, issue invoices, track payments, reconcile with the gateway, issue refunds, run dues reports |

---

## 3. Scope and Feature Requirements

Priority key: **P0** = must have for launch, **P1** = should have, **P2** = nice to have.

### 3.1 Authentication and Authorization (P0)
- FR-AUTH-1: Email + password login for all roles; JWT-based sessions (access token + refresh token).
- FR-AUTH-2: Role-based access control (RBAC) enforced on every API route and every UI route.
- FR-AUTH-3: Forgot/reset password via emailed one-time link (expires in 30 minutes).
- FR-AUTH-4: Forced password change on first login for accounts created by Admin.
- FR-AUTH-5: Account lockout (15 minutes) after 5 failed login attempts.
- FR-AUTH-6: Logout invalidates the refresh token.

### 3.2 Teacher Dashboard

**Home (P0)**
- Greeting, today's lessons on a clock-aware timeline, classes pending attendance, ungraded submissions count, recent announcements.

**Attendance (P0)**
- FR-T-1: Select class/section, subject and date (defaults to today's scheduled lesson).
- FR-T-2: List all enrolled students; mark each as **Present / Absent / Late / Excused**. A "Mark all present" shortcut is provided.
- FR-T-3: Add an optional remark per student.
- FR-T-4: Save or submit the attendance session. Edits are allowed by the same teacher within 24 hours; later edits need Admin approval (P1).
- FR-T-5: View attendance history and per-student percentage for each class.
- FR-T-6: Export attendance report as CSV (P1).
- FR-T-7: When a student is marked Absent, the linked parent gets an in-app alert (and email, P1).

**Announcements (P0)**
- FR-T-8: Create announcements with title, body, optional attachment (PDF/image), priority (Normal / Important / Urgent) and audience: specific class(es), all students, students + parents, or parents only.
- FR-T-9: Edit, delete and pin announcements the teacher authored.
- FR-T-10: Schedule an announcement for later publishing (P1).

**Assignments (P0)**
- FR-T-11: Create an assignment with title, description, subject, class, due date, max marks, attachments and rubric (P1).
- FR-T-12: View submissions, download files, enter marks and feedback, and mark as graded.
- FR-T-13: Late submission flag based on due date.

**Grades (P0)**
- FR-T-14: Enter or edit marks per student for each assessment (assignment, quiz, mid-term, final, practical).
- FR-T-15: Add a teacher comment per student per term (shown on the report card).
- FR-T-16: Grade changes are audit-logged (who, when, old value, new value).

**Messages (P1)**
- FR-T-17: Message individual students or parents; reply to inbound parent/student messages.

**Timetable (P0)**
- FR-T-18: View weekly teaching schedule (read-only; managed by Admin).

**Library (P1)**
- FR-T-19: Search the catalog and check availability; recommend a book for a subject/class (shown to students as "Recommended by faculty") and request that the library acquire a title.

### 3.3 Student Dashboard (read-heavy, with submissions)

**Home (P0)**
- Greeting, today's timeline with the current lesson highlighted, attendance ring (overall %), work due this week, recent grades, latest announcements, upcoming events.

**Attendance (P0)**
- FR-S-1: View overall and subject-wise attendance percentage, plus a calendar/list of daily status.
- FR-S-2: Warning indicator when attendance falls below the college threshold (default 75%, configurable).

**Announcements (P0)**
- FR-S-3: View all announcements targeted at the student's class or the whole college, filter by priority/date, and read/unread state.

**Assignments (P0)**
- FR-S-4: Tabs: **To do / Submitted / Graded**; filter by subject; sort by due date.
- FR-S-5: Detail drawer with brief, rubric, attachments and due date.
- FR-S-6: Submit work by file upload (PDF/DOCX/ZIP/image, max 10 MB) and/or text; resubmit before due date.
- FR-S-7: See marks and teacher feedback once graded.

**Grades / Report Card (P0)**
- FR-S-8: Report card by term/semester with subject marks, grade, teacher comments, overall average and a grade-trend chart.

**Timetable (P0)**
- FR-S-9: Weekly timetable with day/week toggle and a "now" line.

**Messages (P1)**
- FR-S-10: Inbox with search and filters; send message to a teacher of the student's subjects.

**Library (P0)**
- FR-S-14: **Search the library catalog** by title, author, ISBN, subject/category, publisher or keyword, with filters for department, language, edition and availability, and sort by relevance, title or newest.
- FR-S-15: See **live availability** on every result and detail page: *Available* (with number of copies in), *All copies issued* (with the earliest expected return date), *Reference only*, or *Not available / lost*.
- FR-S-16: Book detail page shows cover, author, edition, publisher, year, ISBN, category, description, total copies, copies available, shelf/rack location (e.g. "Section B, Rack 4, Shelf 2") and similar books.
- FR-S-17: **Reserve** a title when all copies are issued; the student is notified when a copy is returned and the reservation is held for a limited time (default 48 hours).
- FR-S-18: **My Library** page: books currently borrowed with due dates, books reserved, borrowing history, overdue warnings, and any library fines (payable through Fees and Payments).
- FR-S-19: Request **renewal** of a borrowed book (once, if nobody has reserved it and it is not overdue).
- FR-S-20: Save books to a personal **wishlist** (P1) and see "Recommended by faculty" books for their subjects (P1).

**Fees and Payments (P0)**
- FR-S-12: View fee invoices (tuition, exam, library, hostel, transport, etc.) with status Paid / Due / Overdue / Partially paid, and payment history.
- FR-S-13: Pay online, in full or in part where the college allows, and download receipts. See Section 3.7.

**Profile (P0)**
- FR-S-11: View profile, change password, toggle light/dark theme.

> Students are read-only for attendance, grades, announcements and timetable. They can write only to: assignment submissions, messages, fee payments, library reservations/renewals/wishlist and their own profile settings.

### 3.4 Parent Dashboard (read-only)

**Home (P0)**
- Child switcher (for parents with more than one child), summary cards for attendance %, latest grades, upcoming due dates and recent announcements.

**Student Grades (P0)**
- FR-P-1: View the linked child's report card, subject marks, teacher comments and grade trend.

**Attendance (P0)**
- FR-P-2: View the child's attendance summary, subject-wise percentage, and daily history.
- FR-P-3: Receive alerts for absences and for attendance dropping below threshold.

**Announcements (P0)**
- FR-P-4: View college-wide announcements and those targeted at the child's class or at parents.

**Assignments (P1)**
- FR-P-5: View the child's assignment list and status (read-only, no submitting).

**Fees and Payments (P0)**
- FR-P-6: View fee schedule, paid/due amounts, due dates and full payment history for each linked child.
- FR-P-9: Pay any invoice online, in full or in part where allowed, and download receipts. See Section 3.7.
- FR-P-10: Receive reminders before the due date and when an invoice becomes overdue.

**Permission Slips / Events (P2)**
- FR-P-7: View and acknowledge permission slips for trips and events.

**Library (P1)**
- FR-P-11: View the child's currently borrowed books, due dates, overdue items and library fines (read-only), and pay library fines through Fees and Payments. Parents may also search the catalog.

**Contact a Teacher (P1)**
- FR-P-8: Send a message to any teacher of the child's subjects.

> Parents can only access data for students linked to their account. Any attempt to access another student's data returns 403. Parents can pay fees, but cannot edit any academic data.

### 3.5 Admin (Minimal, P0)
- FR-A-1: CRUD for users (teachers, students, parents) with bulk import via CSV.
- FR-A-2: CRUD for departments, courses, semesters, classes/sections and subjects.
- FR-A-3: Assign teachers to subject + class; enroll students in classes.
- FR-A-4: Link parents to one or more students.
- FR-A-5: Build the weekly timetable.
- FR-A-6: Configure academic year, terms, grading scale and attendance threshold.
- FR-A-7: Post college-wide announcements.
- FR-A-8: Activate/deactivate accounts; reset passwords.
- FR-A-9: Configure the payment gateway, enabled payment methods and fee categories (shared with Accounts staff).
- FR-A-10: Configure library rules (loan period, books per student, renewal limit, fine per day, reservation hold time) and create Librarian accounts.

### 3.6 Notifications (P1, extended in 3.7)
- In-app notification bell for new announcements, absence alerts, new grades, assignment due reminders, fee due/overdue reminders, payment confirmations, library due-date and reservation-ready alerts, and messages.
- Email notifications as an optional channel (Nodemailer/SMTP). Users can toggle preferences.

### 3.7 Fees and Payments (P0)

**Payment categories (configurable by Accounts)**
Tuition fee, admission/registration fee, exam fee, re-evaluation/re-exam fee, library fee and fines, hostel fee, mess fee, transport/bus fee, lab/practical fee, sports and activity fee, event/trip fee, certificate/transcript request fee, ID card/duplicate card fee, late fine, caution deposit, and "Other" (custom category with description).

**Fee setup (Accounts / Admin)**
- FR-PAY-1: Define a **fee structure** per course, semester and academic year, with line items, amounts, due dates, and optional late-fine rules (flat or per day).
- FR-PAY-2: Support concessions, scholarships and discounts per student (fixed or percentage, with reason).
- FR-PAY-3: Generate **invoices** in bulk for a class/course or individually for one student (e.g., a fine or event fee). Each invoice has a unique number.
- FR-PAY-4: Allow installment plans (e.g., 3 installments) and mark whether part-payment is allowed per invoice.
- FR-PAY-5: Record **offline payments** (cash, cheque, DD, bank transfer) against an invoice with reference number, date and received-by; these generate the same kind of receipt.

**Online payment flow (Student and Parent)**
- FR-PAY-6: Select one or more outstanding invoices (or a custom amount for a partially payable invoice) and pay via the gateway's checkout: UPI, debit/credit cards, netbanking, wallets.
- FR-PAY-7: The server creates the order (amount computed server-side, never trusted from the client), the gateway returns a payment result, and the CMS confirms through a **signature-verified webhook** before marking the invoice paid.
- FR-PAY-8: Payments are idempotent: double-clicks, retries and duplicate webhooks never create duplicate payments or receipts.
- FR-PAY-9: Show clear statuses: Initiated, Pending, Success, Failed. Failed or pending payments can be retried; a pending payment is auto-reconciled with the gateway within minutes.
- FR-PAY-10: On success, generate a **PDF receipt** (college name, receipt number, student name and roll no., invoice items, amount, mode, transaction ID, date) available for download and sent by email.
- FR-PAY-11: Display payment history with filters by child, category, date and status.

**Reminders and alerts**
- FR-PAY-12: Notify parents and students 7 days, 2 days and on the due date, and when an invoice turns overdue; late fines apply automatically according to the configured rule.
- FR-PAY-13: Notify the Accounts team of failed payments and mismatches between gateway and CMS records.

**Refunds and adjustments**
- FR-PAY-14: Accounts can issue full or partial refunds to the original payment method through the gateway, with a mandatory reason. Refund status is visible to the payer.
- FR-PAY-15: Accounts can waive, adjust or cancel an invoice with a reason; every change is audit-logged.

**Reports and reconciliation (Accounts / Admin)**
- FR-PAY-16: Dashboard of collected vs. pending amounts, by category, class and date range.
- FR-PAY-17: Defaulters/dues report with filters, exportable to CSV/Excel.
- FR-PAY-18: Daily settlement/reconciliation report matching CMS payments to gateway settlements.
- FR-PAY-19: Export transaction data in a format that can be imported into the college's accounting software.

**Access rules**
- Students see only their own invoices and payments; parents see only those of linked children; Accounts and Admin see all; Teachers have no access to fee data.
- Optional rule (P1): block access to hall tickets/report card publication when fees above a configured amount are overdue.

### 3.8 Library Management (P0 for catalog + availability, P1 for the rest)

**Goal:** a student can open the portal, search for a book and immediately know whether it is on the shelf, where to find it, or when it will be back.

**Catalog and availability (P0)**
- FR-LIB-1: Each **title** (book record) has one or more physical **copies**, each with a unique accession/barcode number, status and shelf location.
- FR-LIB-2: Copy status values: *Available*, *Issued*, *Reserved (on hold shelf)*, *Reference only (in-library use)*, *Lost*, *Damaged / under repair*, *Withdrawn*.
- FR-LIB-3: Title availability is **derived in real time** from its copies (`availableCopies = copies with status Available`), so it updates the moment the Librarian issues or receives a book.
- FR-LIB-4: Fast search with typo tolerance and filters (Section 3.3, FR-S-14), paginated, with p95 response under 500 ms for catalogs up to 100,000 titles.
- FR-LIB-5: Browse by category/department (e.g., Computer Science, Mathematics, Fiction, Competitive Exams), "New arrivals" and "Most borrowed".

**Circulation: issue, return, renew (P0 for Librarian desk workflow)**
- FR-LIB-6: Librarian issues a copy to a student by scanning/typing the student's roll number and the copy barcode; the system enforces borrowing limits, blocks issue if the student has overdue books or unpaid library fines above a set amount, and sets the due date from the loan period.
- FR-LIB-7: Librarian records a return; the system marks the copy Available (or places it on the hold shelf if reserved) and calculates any fine.
- FR-LIB-8: Renewals follow the rules in FR-S-19, with the Librarian able to override.
- FR-LIB-9: Barcode scanner support using standard keyboard-wedge scanners (no special hardware integration needed) (P1).

**Reservations (P1)**
- FR-LIB-10: Reservations form a first-come-first-served queue per title; when a copy is returned the first student in the queue is notified and has the hold time to collect it, after which the reservation passes to the next student.

**Fines (P1)**
- FR-LIB-11: Overdue fines accrue per day per book (configurable, with an optional cap). Lost-book charges are the book's replacement cost plus a processing fee.
- FR-LIB-12: Fines appear as an invoice under the "Library fee and fines" category, so they can be paid online through Section 3.7 or recorded as cash at the counter.

**Catalog management (Librarian)**
- FR-LIB-13: Add, edit and withdraw titles and copies individually, or **bulk import** from CSV/Excel (title, author, ISBN, category, copies, shelf location).
- FR-LIB-14: ISBN lookup to auto-fill metadata and cover image (P2; optional external book API, with manual entry as the fallback).
- FR-LIB-15: Stock-taking mode to verify shelf contents against the catalog and flag missing copies (P2).

**Reminders and notifications**
- FR-LIB-16: Notify students (and linked parents, for overdue items) 2 days before the due date, on the due date, and when overdue; notify students when a reserved book is ready.

**Reports (Librarian / Admin)**
- FR-LIB-17: Currently issued books, overdue list, most borrowed titles, never-borrowed titles, fines collected, and a student-wise borrowing history, all exportable to CSV.

**Access rules**
- Students and teachers may search the catalog and see availability; students see only their own loans, reservations and fines; parents see only those of linked children; only Librarian and Admin may issue, return, edit the catalog or waive fines.

---

## 4. Permission Matrix

> The **Accounts / Finance Officer** role has the same fee-related rights as Admin (the Admin column above) but no access to academic setup, attendance or grades. The **Librarian** role has the same library-management rights as Admin but no access to fees, attendance, grades or other academic data.

| Capability | Admin | Teacher | Student | Parent |
|---|:---:|:---:|:---:|:---:|
| Manage users, classes, subjects, timetable | ✅ | ❌ | ❌ | ❌ |
| Mark / edit attendance | ✅ (override) | ✅ (own classes) | ❌ | ❌ |
| View attendance | ✅ | ✅ (own classes) | ✅ (self) | ✅ (linked child) |
| Post announcements | ✅ (college-wide) | ✅ (own classes) | ❌ | ❌ |
| View announcements | ✅ | ✅ | ✅ (targeted) | ✅ (targeted) |
| Create assignments | ✅ | ✅ (own subjects) | ❌ | ❌ |
| Submit assignments | ❌ | ❌ | ✅ | ❌ |
| Enter / edit grades | ✅ | ✅ (own subjects) | ❌ | ❌ |
| View grades / report card | ✅ | ✅ (own classes) | ✅ (self) | ✅ (linked child) |
| Messaging | ✅ | ✅ | ✅ (to teachers) | ✅ (to teachers) |
| View invoices and payment history | ✅ | ❌ | ✅ (self) | ✅ (linked child) |
| Pay fees online | ❌ | ❌ | ✅ (self) | ✅ (linked child) |
| Download receipts | ✅ | ❌ | ✅ (self) | ✅ (linked child) |
| Define fee structures, issue invoices, record offline payments | ✅ | ❌ | ❌ | ❌ |
| Issue refunds, waive/adjust invoices, reconcile, finance reports | ✅ | ❌ | ❌ | ❌ |
| Search library catalog and see book availability | ✅ | ✅ | ✅ | ✅ |
| Reserve / renew books, wishlist | ❌ | ❌ | ✅ (self) | ❌ |
| View own borrowed books, due dates and library fines | ✅ | ❌ | ✅ (self) | ✅ (linked child) |
| Manage catalog, issue/return books, library reports | ✅ | ❌ | ❌ | ❌ |

---

## 5. Technical Architecture

### 5.1 Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite, React Router, Bootstrap 5.3 (from the Homeroom template), Axios, TanStack Query (or Redux Toolkit), React Hook Form + Zod |
| Backend | Node.js 20 LTS, Express.js, Mongoose ODM |
| Database | MongoDB (Atlas or self-hosted replica set) |
| Auth | JWT (access 15 min, refresh 7 days, httpOnly cookie), bcrypt password hashing |
| Search | MongoDB text indexes in v1 (MongoDB Atlas Search or Meilisearch if the catalog outgrows it) for typo-tolerant catalog search |
| Payments | Payment gateway SDK/API: Razorpay recommended for India (UPI, cards, netbanking, wallets); Stripe or Cashfree as alternatives. Server-side order creation, hosted checkout, signed webhooks |
| PDF receipts | pdfkit or Puppeteer on the server |
| File storage | Cloud object storage (AWS S3 or Cloudinary) via Multer; local disk in development |
| Email | Nodemailer (SMTP) |
| Validation | Zod or Joi on the API; helmet, express-rate-limit, express-mongo-sanitize, CORS allow-list |
| Testing | Jest + Supertest (API), Vitest + React Testing Library (UI), Playwright (E2E, P1) |
| DevOps | Docker, Docker Compose, GitHub Actions CI/CD, deploy to AWS (EC2/ECS) or Render/Railway |

### 5.2 High-Level Architecture

```
React SPA (role-based routes)
        │  HTTPS / REST (JSON)
        ▼
Express API ── auth middleware ── RBAC middleware ── controllers ── services
        │                                                          │
        ▼                                                          ▼
   MongoDB (Mongoose)                                   S3 / Cloudinary (files)
                                                        SMTP (emails)
                                                        Payment Gateway ⇄ Webhooks
```

### 5.3 Suggested Project Structure

```
college-management-system/
├── client/                     # React app
│   └── src/
│       ├── api/                # axios instance + service calls
│       ├── components/         # shared UI (cards, tables, drawer, timeline)
│       ├── layouts/            # TeacherLayout, StudentLayout, ParentLayout
│       ├── pages/
│       │   ├── auth/
│       │   ├── teacher/        # Dashboard, Attendance, Announcements, Assignments, Grades
│       │   ├── student/        # Dashboard, Assignments, Grades, Timetable, Messages
│       │   └── parent/         # Dashboard, Grades, Attendance, Announcements, Fees
│       ├── routes/             # ProtectedRoute with role guard
│       ├── context/            # AuthContext, ThemeContext
│       └── styles/             # Homeroom tokens (CSS custom properties)
├── server/
│   └── src/
│       ├── config/
│       ├── models/
│       ├── routes/
│       ├── controllers/
│       ├── services/
│       ├── middleware/         # auth, rbac, validate, error, upload
│       └── utils/
├── docker-compose.yml
└── README.md
```

---

## 6. Data Model (MongoDB / Mongoose)

> All collections include `createdAt` and `updatedAt` timestamps.

**User**
`{ _id, name, email (unique), passwordHash, role: 'admin'|'teacher'|'student'|'parent', phone, avatarUrl, isActive, mustChangePassword, lastLoginAt }`

**Student** (profile)
`{ _id, user → User, rollNo (unique), class → Class, department → Department, semester, admissionYear, parents: [→ Parent], dob, address }`

**Teacher** (profile)
`{ _id, user → User, employeeId (unique), department, subjects: [→ Subject] }`

**Parent** (profile)
`{ _id, user → User, children: [→ Student], relation }`

**Department** `{ _id, name, code }`

**Class** (section)
`{ _id, name, course, semester, section, academicYear, students: [→ Student] }`

**Subject**
`{ _id, name, code, department, credits }`

**CourseAssignment** (who teaches what)
`{ _id, teacher → Teacher, subject → Subject, class → Class }`

**TimetableEntry**
`{ _id, class, subject, teacher, dayOfWeek (0-6), startTime, endTime, room }`

**AttendanceSession**
`{ _id, class, subject, teacher, date, period, records: [{ student → Student, status: 'present'|'absent'|'late'|'excused', remark }], lockedAt }`
Unique index on `(class, subject, date, period)`.

**Announcement**
`{ _id, title, body, priority: 'normal'|'important'|'urgent', author → User, audience: { type: 'all'|'class'|'students'|'parents', classes: [→ Class] }, attachments: [{ url, name, size }], isPinned, publishAt, expiresAt }`

**Assignment**
`{ _id, title, description, subject, class, teacher, dueDate, maxMarks, attachments, rubric: [{ criterion, points }] }`

**Submission**
`{ _id, assignment, student, files: [], text, submittedAt, isLate, marks, feedback, gradedBy, gradedAt, status: 'submitted'|'graded' }`
Unique index on `(assignment, student)`.

**Grade**
`{ _id, student, subject, term, assessmentType, title, marksObtained, maxMarks, enteredBy, remarks }`

**TermResult** (report card)
`{ _id, student, term, subjectResults: [{ subject, total, grade, teacherComment }], overallAverage, overallGrade }`

**Message**
`{ _id, threadId, from → User, to → User, subject, body, readAt }`

**Notification**
`{ _id, user, type, title, body, link, readAt }`

**FeeCategory**
`{ _id, name, code, description, isActive }`

**FeeStructure**
`{ _id, course, semester, academicYear, items: [{ category → FeeCategory, title, amount }], dueDate, lateFine: { type: 'flat'|'perDay', amount, maxCap }, allowPartPayment, installments: [{ title, amount, dueDate }] }`

**Concession**
`{ _id, student, category, type: 'fixed'|'percent', value, reason, approvedBy }`

**FeeInvoice**
`{ _id, invoiceNo (unique), student, academicYear, items: [{ category, title, amount, concession }], subtotal, discount, fine, totalAmount, amountPaid, balance, dueDate, status: 'unpaid'|'partial'|'paid'|'overdue'|'cancelled'|'waived', allowPartPayment, createdBy }`

**Payment**
`{ _id, invoices: [{ invoice → FeeInvoice, amount }], payer → User, student, amount, currency: 'INR', mode: 'online'|'cash'|'cheque'|'dd'|'bank_transfer', gateway: { name, orderId, paymentId, signature, method, rawStatus }, idempotencyKey (unique), status: 'initiated'|'pending'|'success'|'failed'|'refunded'|'partially_refunded', failureReason, paidAt, receipt → Receipt, recordedBy (offline only), referenceNo }`

**Receipt**
`{ _id, receiptNo (unique), payment, student, pdfUrl, issuedAt }`

**Refund**
`{ _id, payment, amount, reason, gatewayRefundId, status: 'initiated'|'processed'|'failed', initiatedBy, processedAt }`

**WebhookEvent**
`{ _id, eventId (unique), type, payload, signatureValid, processedAt }`: stored for idempotent webhook handling and debugging.

> The CMS **never stores card numbers, CVV, UPI PINs or netbanking credentials**; only gateway-issued IDs and masked metadata are kept.

**Book** (title record)
`{ _id, title, subtitle, authors: [String], isbn10, isbn13, publisher, edition, year, language, category, department, tags: [String], description, coverUrl, pages, totalCopies, availableCopies, isReferenceOnly, recommendedFor: [→ Subject], addedBy }`
Text index on `title, authors, isbn10, isbn13, tags, category`. `totalCopies` and `availableCopies` are kept in sync by the circulation service (or computed on read).

**BookCopy**
`{ _id, book → Book, accessionNo (unique), barcode (unique), status: 'available'|'issued'|'reserved'|'reference'|'lost'|'damaged'|'withdrawn', location: { section, rack, shelf }, acquiredOn, price, condition }`

**BookLoan** (issue record)
`{ _id, copy → BookCopy, book → Book, student → Student, issuedBy → User, issuedAt, dueDate, returnedAt, receivedBy, renewals, status: 'issued'|'returned'|'overdue'|'lost', fineAmount, fineInvoice → FeeInvoice }`
Index on `(student, status)` and `(dueDate, status)`.

**BookReservation**
`{ _id, book, student, createdAt, status: 'waiting'|'ready'|'collected'|'expired'|'cancelled', readyAt, holdUntil, assignedCopy → BookCopy }`

**LibrarySettings**
`{ loanDays, maxBooksPerStudent, maxRenewals, finePerDay, fineCap, reservationHoldHours, blockIssueIfFinesAbove }`

**AuditLog**
`{ _id, actor, action, entity, entityId, before, after, ip }`. Covers grade, attendance, invoice, waiver, refund, fee-structure, catalog and fine-waiver changes.

**Key indexes:** `Book` text index, `BookCopy.barcode`, `BookCopy(book, status)`, `BookLoan(student, status)`, `FeeInvoice.invoiceNo`, `FeeInvoice(student, status)`, `Payment.idempotencyKey`, `Payment(gateway.orderId)`, `WebhookEvent.eventId`, `User.email`, `Student.rollNo`, `AttendanceSession(class, date)`, `Grade(student, subject, term)`, `Announcement(audience.classes, publishAt)`, `Notification(user, readAt)`.

---

## 7. REST API Specification (Summary)

Base path: `/api/v1`. All routes except `/auth/login`, `/auth/forgot-password` and `/auth/reset-password` require a valid JWT.

### Auth
| Method | Endpoint | Description |
|---|---|---|
| POST | `/auth/login` | Login, returns access token and sets refresh cookie |
| POST | `/auth/refresh` | Issue new access token |
| POST | `/auth/logout` | Invalidate refresh token |
| POST | `/auth/forgot-password` | Send reset link |
| POST | `/auth/reset-password` | Reset with token |
| PATCH | `/auth/change-password` | Change own password |
| GET | `/auth/me` | Current user + profile |

### Attendance
| Method | Endpoint | Roles | Description |
|---|---|---|---|
| GET | `/attendance/sessions/new?class=&subject=&date=` | Teacher | Roster for marking |
| POST | `/attendance/sessions` | Teacher | Submit attendance session |
| PUT | `/attendance/sessions/:id` | Teacher, Admin | Edit session (window enforced) |
| GET | `/attendance/class/:classId` | Teacher, Admin | Class history |
| GET | `/attendance/student/:studentId` | Student (self), Parent (child), Teacher, Admin | Summary + daily records |

### Announcements
| Method | Endpoint | Roles | Description |
|---|---|---|---|
| POST | `/announcements` | Teacher, Admin | Create |
| GET | `/announcements` | All | List those visible to the caller (filtered server-side) |
| GET | `/announcements/:id` | All | Detail |
| PUT | `/announcements/:id` | Author, Admin | Update |
| DELETE | `/announcements/:id` | Author, Admin | Delete |

### Assignments and Submissions
| Method | Endpoint | Roles | Description |
|---|---|---|---|
| POST | `/assignments` | Teacher | Create |
| GET | `/assignments` | Teacher, Student, Parent | List (scoped by role) |
| GET | `/assignments/:id` | Scoped | Detail |
| POST | `/assignments/:id/submissions` | Student | Submit / resubmit |
| GET | `/assignments/:id/submissions` | Teacher | All submissions |
| PATCH | `/submissions/:id/grade` | Teacher | Marks + feedback |

### Grades
| Method | Endpoint | Roles | Description |
|---|---|---|---|
| POST | `/grades` | Teacher | Enter marks (single or bulk) |
| PUT | `/grades/:id` | Teacher, Admin | Edit (audit logged) |
| GET | `/grades/student/:studentId` | Student (self), Parent (child), Teacher, Admin | Grades list |
| GET | `/report-card/student/:studentId?term=` | Student (self), Parent (child), Teacher, Admin | Report card + trend data |
| POST | `/report-card/comments` | Teacher | Term comment |

### Fees and Payments
| Method | Endpoint | Roles | Description |
|---|---|---|---|
| GET | `/fees/invoices?student=&status=` | Student (self), Parent (child), Accounts, Admin | List invoices |
| GET | `/fees/invoices/:id` | Scoped | Invoice detail with line items |
| POST | `/payments/orders` | Student, Parent | Create gateway order for selected invoices (amount computed server-side, requires idempotency key) |
| POST | `/payments/verify` | Student, Parent | Verify checkout signature after redirect/callback |
| POST | `/payments/webhook` | Gateway only | Signed webhook (no JWT; signature verified, raw body required) |
| GET | `/payments?student=&from=&to=&status=` | Scoped | Payment history |
| GET | `/payments/:id/receipt` | Scoped | Download PDF receipt |
| POST | `/fees/structures` | Accounts, Admin | Create fee structure |
| POST | `/fees/invoices/generate` | Accounts, Admin | Bulk-generate invoices for a class/course |
| POST | `/fees/invoices` | Accounts, Admin | Create one-off invoice (fine, event, certificate fee, etc.) |
| PATCH | `/fees/invoices/:id` | Accounts, Admin | Adjust, waive or cancel (reason required) |
| POST | `/payments/offline` | Accounts, Admin | Record cash/cheque/DD/bank-transfer payment |
| POST | `/payments/:id/refund` | Accounts, Admin | Initiate full or partial refund |
| GET | `/reports/fees/collection`, `/reports/fees/defaulters`, `/reports/fees/reconciliation` | Accounts, Admin | Finance reports (CSV export) |

### Library
| Method | Endpoint | Roles | Description |
|---|---|---|---|
| GET | `/library/books?q=&category=&department=&author=&available=true&sort=&page=` | All | Search catalog; each result includes `availableCopies`, `totalCopies`, `status`, `expectedReturnDate` |
| GET | `/library/books/:id` | All | Book detail with shelf location(s), availability and similar books |
| GET | `/library/categories` | All | Categories/departments for filters |
| POST | `/library/books/:id/reserve` | Student | Join the reservation queue |
| DELETE | `/library/reservations/:id` | Student | Cancel a reservation |
| POST | `/library/loans/:id/renew` | Student | Request renewal |
| GET | `/library/me` | Student | My loans, reservations, history, fines |
| GET | `/library/students/:studentId` | Parent (child), Librarian, Admin | A student's loans and fines |
| POST | `/library/wishlist/:bookId`, DELETE same | Student | Wishlist (P1) |
| POST | `/library/books`, PUT `/library/books/:id`, DELETE `/library/books/:id` | Librarian, Admin | Manage titles |
| POST | `/library/books/:id/copies`, PUT `/library/copies/:id` | Librarian, Admin | Manage copies |
| POST | `/library/books/import` | Librarian, Admin | Bulk CSV/Excel import |
| POST | `/library/loans` | Librarian, Admin | Issue a copy (student + barcode) |
| POST | `/library/loans/:id/return` | Librarian, Admin | Return a copy, compute fine |
| GET | `/library/reports/issued`, `/overdue`, `/popular`, `/fines` | Librarian, Admin | Reports (CSV export) |
| GET/PUT | `/library/settings` | Admin | Loan rules |

### Other
- `GET /timetable?class=|teacher=|student=`
- `GET /messages`, `POST /messages`, `PATCH /messages/:id/read`
- `GET /notifications`, `PATCH /notifications/:id/read`
- `GET /parent/children`, `GET /parent/children/:id/summary` (includes dues and library summary)
- `GET /dashboard/teacher`, `GET /dashboard/student`, `GET /dashboard/parent`
- Admin: `/admin/users`, `/admin/classes`, `/admin/subjects`, `/admin/timetable`, `/admin/settings` (full CRUD + CSV import), `/admin/payment-settings`, `/admin/library-settings`

**Standard response envelope:**
```json
{ "success": true, "data": {}, "message": "", "meta": { "page": 1, "limit": 20, "total": 120 } }
```
Errors: `{ "success": false, "error": { "code": "FORBIDDEN", "message": "..." } }`

---

## 8. UI / UX Requirements

The front end is built from the **Homeroom** template and adapted to React.

| Homeroom page | CMS screen(s) | Role(s) |
|---|---|---|
| `index.html` | Role-specific home dashboard (timeline, attendance ring, due work, recent grades, announcements, events) | Teacher, Student, Parent |
| `assignments.html` | Assignments list with To do / Submitted / Graded tabs, detail drawer, file-drop submission. Teacher variant: create assignment + submissions review | Student, Teacher |
| `grades.html` | Report card with SVG grade-trend chart and teacher comments. Teacher variant: grade-entry table | Student, Parent, Teacher |
| `timetable.html` | Weekly timetable with day/week toggle and live "now" line | All |
| `messages.html` | Two-pane inbox with search, filters, reply box | All |
| `parent.html` | Child switcher, attendance alerts, fees and payments, permission slips, contact a teacher. The template's "Pay fees" dialog becomes the real checkout flow | Parent |
| **New** | Teacher attendance marking screen (roster with Present/Absent/Late/Excused toggles) | Teacher |
| **New** | Announcement composer + list | Teacher, Admin |
| **New** | Admin console (users, classes, subjects, timetable, settings) | Admin |
| **New** | Fees page: outstanding invoices, select-and-pay summary, gateway checkout, payment status screen, payment history, receipt download | Student, Parent |
| **New** | Accounts console: fee structures, invoice generation, offline payment entry, refunds, collection/defaulters/reconciliation reports | Accounts, Admin |
| **New** | Library search: search bar, filters (category, department, author, availability), result cards with cover, author and a clear **Available / All issued / Reference** badge | All |
| **New** | Book detail: availability count, shelf location, expected return date, Reserve button, similar books | All |
| **New** | My Library: borrowed (with due dates), reserved, history, fines with Pay button | Student, Parent (read-only) |
| **New** | Librarian console: issue/return desk (scan roll no. + barcode), catalog and copies management, bulk import, overdue and reports | Librarian, Admin |
| **New** | Login, forgot/reset password | All |

**UX principles**
- Warm, encouraging tone; indigo and coral palette; Nunito headings and Figtree body text; light and dark themes (persisted per user).
- Mobile-first and responsive down to 360px; touch-friendly attendance toggles.
- Accessible: WCAG 2.1 AA contrast, keyboard navigation, ARIA labels on drawers/tabs, visible focus states.
- Empty, loading and error states for every list and chart.
- The sidebar navigation shows only items allowed for the logged-in role.

---

## 9. Non-Functional Requirements

| Area | Requirement |
|---|---|
| **Performance** | P95 API latency under 500 ms for standard reads; dashboards load in under 2.5 s on a typical 4G connection; paginated lists (default 20) |
| **Scalability** | Support at least 5,000 students, 300 teachers, 8,000 parents and 500 concurrent users in v1 |
| **Security** | HTTPS only; bcrypt (cost ≥ 12); httpOnly + Secure + SameSite cookies for refresh tokens; input validation and sanitization; rate limiting; helmet headers; file type and size checks; least-privilege DB user; no secrets in the repo |
| **Catalog search** | Library search returns in under 500 ms (P95) for up to 100,000 titles; availability on result cards is never more than a few seconds stale; searches are tolerant of minor typos and partial words |
| **Payment security** | Use the gateway's hosted checkout so card data never touches our servers (keeps the CMS out of PCI-DSS scope beyond SAQ-A); verify webhook signatures; compute amounts server-side; idempotency keys on order creation; store only gateway IDs and masked data; restrict refund and waiver actions to Accounts/Admin with audit logging; separate gateway keys for test and production |
| **Payment reliability** | Webhook retries handled idempotently; scheduled job reconciles pending payments with the gateway every 10 minutes; the payer never sees "paid" until the server confirms success |
| **Privacy** | Students' and parents' data is visible only to authorized roles; audit log for grade and attendance changes; data retention policy configurable by Admin |
| **Availability** | 99.5% uptime target; automated daily DB backups with 30-day retention |
| **Reliability** | Idempotent attendance submission; unique indexes prevent duplicates |
| **Compatibility** | Latest two versions of Chrome, Edge, Firefox, Safari; iOS Safari and Android Chrome |
| **Observability** | Structured logs (pino/winston), request IDs, error tracking (Sentry, P1), health endpoint `/health` |
| **Maintainability** | ESLint + Prettier, conventional commits, at least 70% unit-test coverage on services |
| **Localization** | English in v1; strings kept in resource files to allow Hindi/Marathi later (P2) |

---

## 10. Key User Flows

**Flow 1: Teacher takes attendance**
1. Teacher logs in and lands on the dashboard, which shows "Attendance pending" for the current lesson.
2. Opens Attendance, selects class, subject and date (pre-filled from the timetable).
3. Roster loads; teacher marks the exceptions (default all Present).
4. Submits. The system saves the session and recalculates each student's percentage.
5. Parents of absent students receive a notification. Students see the update on their dashboard.

**Flow 2: Teacher posts an announcement**
1. Teacher opens Announcements, then New.
2. Enters title, body, priority and audience (e.g., "CS-3A students + parents").
3. Publishes. Targeted students and parents get a notification and see it in their feed.

**Flow 3: Student submits an assignment**
1. Student opens Assignments, To do tab, then clicks an item to open the drawer.
2. Reads brief and rubric, uploads a file and submits.
3. Item moves to Submitted. Teacher is notified. After grading, it moves to Graded with marks and feedback.

**Flow 4: Parent reviews progress**
1. Parent logs in and selects a child (if more than one).
2. Home shows attendance %, latest grades and recent announcements.
3. Opens Grades for the report card and trend chart, or Attendance for daily history.
4. Optionally messages a teacher.

**Flow 5: Parent pays a fee**
1. Parent opens Fees, selects the child, and sees outstanding invoices (e.g., Semester 3 tuition, exam fee).
2. Selects invoices (or enters a partial amount if allowed) and clicks Pay.
3. The server creates an order and the gateway checkout opens (UPI/card/netbanking).
4. After payment, the gateway sends a signed webhook; the server marks the invoice Paid, generates the receipt and notifies the parent and student.
5. Parent downloads the PDF receipt from payment history. If the payment fails or is pending, the status page explains it and offers a retry.

**Flow 6: Accounts team issues and tracks fees**
1. Accounts defines the fee structure for a course and semester and generates invoices for the whole class.
2. Parents and students are notified; reminders go out before the due date.
3. Offline payments (cash/cheque) are recorded at the counter and produce receipts.
4. At day end, Accounts reviews the collection and reconciliation reports and follows up on defaulters.

**Flow 7: Student finds out if a book is available**
1. Student opens Library and types "Operating System Concepts" (or an author or ISBN).
2. Results show matching books with a badge, for example *Available: 3 of 5 copies* or *All copies issued, back by 18 Dec*.
3. Opens the book detail to see edition, description and the shelf location (e.g., Section B, Rack 4, Shelf 2).
4. If no copy is in, taps **Reserve**. When a copy is returned the student is notified and has 48 hours to collect it.
5. At the library desk the Librarian scans the student's roll number and the book barcode to issue it; the book shows up under **My Library** with its due date.

**Flow 8: Librarian issues and receives books**
1. Librarian opens the issue/return desk and scans the student's ID, then the book barcode.
2. The system checks limits, overdue books and fines, issues the copy and sets the due date.
3. On return the Librarian scans the barcode; availability updates immediately for everyone, the next reservation (if any) is notified, and any overdue fine is turned into a payable invoice.

---

## 11. Success Metrics (KPIs)

| Metric | Target (3 months post-launch) |
|---|---|
| Attendance sessions submitted digitally | ≥ 95% of scheduled lessons |
| Average time to mark attendance for a class | ≤ 60 seconds |
| Weekly active students | ≥ 80% |
| Parent account activation | ≥ 70% |
| Announcement read rate within 24 hours | ≥ 75% |
| Assignments submitted on the portal | ≥ 85% |
| Fees collected through the portal (vs. total collected) | ≥ 70% |
| Payment success rate (excluding user cancellations) | ≥ 95% |
| Gateway-to-CMS reconciliation mismatches | 0 unresolved after 24 hours |
| Reduction in average days-to-pay after invoice issue | ≥ 30% |
| Library searches that return a result with a clear availability status | ≥ 95% |
| Students who use the library catalog at least once a month | ≥ 50% |
| Catalog availability accuracy (spot-check vs. shelf) | ≥ 98% |
| Reduction in overdue books after reminders | ≥ 25% |
| Critical bugs in production | 0 open for more than 48 hours |
| User satisfaction (in-app survey) | ≥ 4.0 / 5 |

---

## 12. Release Plan and Milestones

| Phase | Duration | Deliverables |
|---|---|---|
| **0. Setup** | Week 1 | Repo, CI, Docker Compose, Mongo schema, design tokens ported from Homeroom, auth skeleton |
| **1. Auth + Admin** | Weeks 2–3 | Login/reset, RBAC, Admin CRUD (users, classes, subjects, parent links), CSV import |
| **2. Teacher core** | Weeks 4–5 | Timetable, attendance marking + history, announcements |
| **3. Student dashboard** | Weeks 6–7 | Home, attendance, announcements, timetable, assignments + submissions |
| **4. Grades + Parent dashboard** | Weeks 8–9 | Grade entry, report card + trend chart, parent views and child switcher, notifications |
| **5. Fees and payments** | Weeks 10–12 | Fee structures, invoice generation, gateway integration (test mode), webhooks, receipts, offline payments, refunds, finance reports, reminders |
| **6. Library + messaging + polish** | Weeks 13–15 | Catalog, copies and bulk import, search with live availability, book detail, issue/return desk, reservations and renewals, My Library, library fines linked to invoices; messages, email notifications, dark mode, accessibility pass |
| **7. QA + Launch** | Weeks 16–18 | E2E tests (including payment failure/duplicate webhook cases), security review, gateway go-live approval/KYC, load test, UAT with a pilot class, production deploy |

**MVP (P0) definition:** Auth, Admin setup, Teacher attendance and announcements, Student dashboard (view attendance, announcements, grades, timetable, assignments), Parent dashboard (view grades, attendance, announcements), and **fee invoices with online payment, receipts and basic Accounts reports**, and the **library catalog with live book availability** for students.

---

## 13. Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Incorrect parent-to-student linking exposes data | High | Admin-only linking, server-side ownership checks on every route, automated authorization tests |
| Teachers resist new attendance workflow | Medium | One-tap defaults, training session, pilot with a few champion teachers |
| Poor connectivity in classrooms | Medium | Lightweight payloads, retry with local draft of attendance (P1) |
| Grade tampering | High | Audit log, edit windows, Admin approval for late changes |
| Scope creep (fees, LMS, etc.) | Medium | Strict P0/P1/P2 prioritization, change-request process |
| Duplicate or lost payment confirmations | High | Idempotency keys, signed webhooks, scheduled reconciliation job, manual reconcile tool for Accounts |
| Payment fraud or amount tampering | High | Server-side amount calculation, signature verification, gateway risk tools, rate limiting on order creation |
| Gateway onboarding/KYC delays | Medium | Start the merchant account application in Phase 0; build and test against sandbox meanwhile |
| Catalog data is incomplete or availability is inaccurate | High | Bulk import tooling, barcode-based issue/return only through the system, stock-taking mode (P2), "last updated" shown on availability |
| Librarian workflow slower than the paper register | Medium | Keyboard-first desk screen with scanner support, training, parallel run for 2 weeks |
| Large file uploads degrade performance | Low | 10 MB limit, direct-to-S3 uploads via pre-signed URLs |

---

## 14. Assumptions and Open Questions

**Assumptions**
- One college, single tenant in v1 (multi-college support is a P2 item).
- Admin creates all accounts; there is no public self-registration.
- Each lesson has a scheduled timetable entry that attendance links to.
- Grading scale and attendance threshold are configurable but global.
- Payments are in INR through one gateway (Razorpay assumed), with the college holding the merchant account.
- The library already has (or can prepare) a catalog in spreadsheet form for bulk import, and each physical copy will get a barcode label.
- The college will supply its fee structure, concession rules and receipt format.

**Open questions**
1. Should attendance be per lesson/period or per day only?
2. Should parents be able to see assignment details, or just grades and attendance?
3. Is email delivery required at launch, or is in-app notification enough?
4. What grading scale does the college use (percentage, letter grade, GPA)?
5. Are SMS/WhatsApp alerts needed for absences?
6. Which payment gateway does the college prefer, and who bears the gateway/transaction charges (college or payer)?
7. Are part payments and installments allowed for all fees or only tuition?
8. What are the late-fine rules and refund/cancellation policy?
9. Do receipts need GST details or a specific format/80G-style tax statement?
10. Should unpaid dues block hall tickets or report card access?
11. How many books can a student borrow, for how many days, and what is the fine per overdue day?
12. Does the library have a digital catalog today, and how many titles and copies are there?
13. Should the library also lend to teachers, and should teachers see who has borrowed a book?
14. Are some books reference-only, or restricted to certain departments or years?

---

## 15. Appendix: Environment Variables (Server)

```
NODE_ENV=development
PORT=5000
MONGO_URI=mongodb://localhost:27017/college_cms
JWT_ACCESS_SECRET=change_me
JWT_REFRESH_SECRET=change_me_too
JWT_ACCESS_EXPIRES=15m
JWT_REFRESH_EXPIRES=7d
CLIENT_URL=http://localhost:5173
SMTP_HOST=
SMTP_PORT=
SMTP_USER=
SMTP_PASS=
S3_BUCKET=
S3_REGION=
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
ATTENDANCE_THRESHOLD=75
PAYMENT_GATEWAY=razorpay
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=
PAYMENT_CURRENCY=INR
RECEIPT_PREFIX=RCPT
INVOICE_PREFIX=INV
LIBRARY_LOAN_DAYS=14
LIBRARY_MAX_BOOKS=3
LIBRARY_MAX_RENEWALS=1
LIBRARY_FINE_PER_DAY=2
LIBRARY_RESERVATION_HOLD_HOURS=48
```
