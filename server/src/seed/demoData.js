const bcrypt = require('bcryptjs');
const env = require('../config/env');
const {
  User,
  Student,
  Teacher,
  Parent,
  Department,
  Class,
  Subject,
  CourseAssignment,
  TimetableEntry,
  CollegeSettings,
  AttendanceSession,
  Announcement,
  Assignment,
  Submission,
  Grade,
  TermResult,
  Message,
  Notification,
  FeeCategory,
  FeeStructure,
  Concession,
  FeeInvoice,
  Payment,
  Receipt,
  Book,
  BookCopy,
  BookLoan,
  BookReservation,
  LibrarySettings,
  WishlistItem,
} = require('../models');

function daysAgo(n) {
  const d = new Date(Date.now() - n * 86400000);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

function daysFromNow(n) {
  return new Date(Date.now() + n * 86400000);
}

async function seedDemoData({ reset = false } = {}) {
  if (!reset) {
    const existingAdmin = await User.findOne({ email: 'admin@campusone.edu' });
    if (existingAdmin) {
      return { skipped: true };
    }
  } else {
    await Promise.all([
      User.deleteMany({}),
      Student.deleteMany({}),
      Teacher.deleteMany({}),
      Parent.deleteMany({}),
      Department.deleteMany({}),
      Class.deleteMany({}),
      Subject.deleteMany({}),
      CourseAssignment.deleteMany({}),
      TimetableEntry.deleteMany({}),
      CollegeSettings.deleteMany({}),
      AttendanceSession.deleteMany({}),
      Announcement.deleteMany({}),
      Assignment.deleteMany({}),
      Submission.deleteMany({}),
      Grade.deleteMany({}),
      TermResult.deleteMany({}),
      Message.deleteMany({}),
      Notification.deleteMany({}),
      FeeCategory.deleteMany({}),
      FeeStructure.deleteMany({}),
      Concession.deleteMany({}),
      FeeInvoice.deleteMany({}),
      Payment.deleteMany({}),
      Receipt.deleteMany({}),
      Book.deleteMany({}),
      BookCopy.deleteMany({}),
      BookLoan.deleteMany({}),
      BookReservation.deleteMany({}),
      LibrarySettings.deleteMany({}),
      WishlistItem.deleteMany({}),
    ]);
  }

  await CollegeSettings.create({
    collegeName: 'CampusOne Institute of Technology',
    academicYear: '2026-27',
    currentTerm: 'Fall 2026',
    terms: ['Spring 2026', 'Fall 2026'],
    attendanceThreshold: 75,
    paymentGateway: env.paymentGateway,
  });

  await LibrarySettings.create(env.libraryDefaults);

  const hash = await bcrypt.hash('Password@123', env.bcryptRounds);

  const [adminUser, teacher1User, teacher2User, s1User, s2User, s3User, parentUser, libUser, accUser] =
    await User.create([
      { name: 'Dr. Meera Nair', email: 'admin@campusone.edu', passwordHash: hash, role: 'admin', phone: '+91 98200 10001' },
      { name: 'Prof. Rajesh Kulkarni', email: 'teacher@campusone.edu', passwordHash: hash, role: 'teacher', phone: '+91 98200 10002' },
      { name: 'Prof. Ananya Rao', email: 'teacher2@campusone.edu', passwordHash: hash, role: 'teacher', phone: '+91 98200 10003' },
      { name: 'Aarav Sharma', email: 'student@campusone.edu', passwordHash: hash, role: 'student', phone: '+91 98200 10004' },
      { name: 'Diya Patel', email: 'student2@campusone.edu', passwordHash: hash, role: 'student', phone: '+91 98200 10005' },
      { name: 'Rohan Verma', email: 'student3@campusone.edu', passwordHash: hash, role: 'student', phone: '+91 98200 10006' },
      { name: 'Vikram Sharma', email: 'parent@campusone.edu', passwordHash: hash, role: 'parent', phone: '+91 98200 10007' },
      { name: 'Kavita Joshi', email: 'librarian@campusone.edu', passwordHash: hash, role: 'librarian', phone: '+91 98200 10008' },
      { name: 'Suresh Menon', email: 'accounts@campusone.edu', passwordHash: hash, role: 'accounts', phone: '+91 98200 10009' },
    ]);

  const [csDept, ecDept] = await Department.create([
    { name: 'Computer Science', code: 'CS' },
    { name: 'Electronics & Comm.', code: 'EC' },
  ]);

  const [cs3a, cs5a] = await Class.create([
    { name: 'CS-3A', course: 'B.Tech CS', semester: 3, section: 'A', academicYear: '2026-27', department: csDept._id },
    { name: 'CS-5A', course: 'B.Tech CS', semester: 5, section: 'A', academicYear: '2026-27', department: csDept._id },
  ]);

  const [subDs, subOs, subDb, subCn, subDl] = await Subject.create([
    { name: 'Data Structures & Algorithms', code: 'CS301', department: csDept._id, credits: 4 },
    { name: 'Operating Systems', code: 'CS302', department: csDept._id, credits: 4 },
    { name: 'Database Management Systems', code: 'CS303', department: csDept._id, credits: 4 },
    { name: 'Computer Networks', code: 'CS501', department: csDept._id, credits: 4 },
    { name: 'Digital Logic Design', code: 'EC301', department: ecDept._id, credits: 3 },
  ]);

  const [t1, t2] = await Teacher.create([
    { user: teacher1User._id, employeeId: 'FAC-101', department: csDept._id, subjects: [subDs._id, subOs._id, subCn._id] },
    { user: teacher2User._id, employeeId: 'FAC-102', department: csDept._id, subjects: [subDb._id, subDl._id] },
  ]);

  const [s1, s2, s3] = await Student.create([
    { user: s1User._id, rollNo: 'CS24001', class: cs3a._id, department: csDept._id, semester: 3, admissionYear: 2024 },
    { user: s2User._id, rollNo: 'CS24002', class: cs3a._id, department: csDept._id, semester: 3, admissionYear: 2024 },
    { user: s3User._id, rollNo: 'CS23010', class: cs5a._id, department: csDept._id, semester: 5, admissionYear: 2023 },
  ]);

  const parent = await Parent.create({
    user: parentUser._id,
    children: [s1._id, s3._id],
    relation: 'Father',
  });
  s1.parents = [parent._id];
  s3.parents = [parent._id];
  await Promise.all([s1.save(), s3.save()]);

  cs3a.students = [s1._id, s2._id];
  cs5a.students = [s3._id];
  await Promise.all([cs3a.save(), cs5a.save()]);

  await CourseAssignment.create([
    { teacher: t1._id, subject: subDs._id, class: cs3a._id },
    { teacher: t1._id, subject: subOs._id, class: cs3a._id },
    { teacher: t2._id, subject: subDb._id, class: cs3a._id },
    { teacher: t1._id, subject: subCn._id, class: cs5a._id },
  ]);

  // Ensure every weekday + today has lessons
  const todayDow = new Date().getDay();
  const days = [...new Set([0, 1, 2, 3, 4, 5, todayDow])];
  const ttEntries = [];
  for (const d of days) {
    if (d === 6) continue;
    ttEntries.push(
      { class: cs3a._id, subject: subDs._id, teacher: t1._id, dayOfWeek: d, period: 1, startTime: '09:00', endTime: '10:00', room: 'LH-201' },
      { class: cs3a._id, subject: subOs._id, teacher: t1._id, dayOfWeek: d, period: 2, startTime: '10:15', endTime: '11:15', room: 'LH-201' },
      { class: cs3a._id, subject: subDb._id, teacher: t2._id, dayOfWeek: d, period: 3, startTime: '11:30', endTime: '12:30', room: 'LAB-3' },
      { class: cs5a._id, subject: subCn._id, teacher: t1._id, dayOfWeek: d, period: 4, startTime: '14:00', endTime: '15:00', room: 'LH-305' }
    );
  }
  await TimetableEntry.create(ttEntries);

  // Past attendance sessions (s1 = ~88%, s2 = ~50% below threshold!)
  const attSessions = [];
  for (let i = 1; i <= 6; i += 1) {
    attSessions.push({
      class: cs3a._id,
      subject: i % 2 === 0 ? subOs._id : subDs._id,
      teacher: t1._id,
      date: daysAgo(i),
      period: (i % 2) + 1,
      lockedAt: i === 1 ? daysFromNow(1) : daysAgo(i - 1),
      records: [
        { student: s1._id, status: i === 5 ? 'absent' : 'present', remark: i === 5 ? 'Medical leave' : '' },
        { student: s2._id, status: i <= 3 ? 'absent' : 'present', remark: i <= 3 ? 'Uninformed' : '' },
      ],
    });
  }
  await AttendanceSession.create(attSessions);

  // Announcements
  await Announcement.create([
    {
      title: 'Mid-Term Examination Schedule Published',
      body: 'Mid-term exams for Fall 2026 begin next Monday. Seating plans are posted outside block A and on your timetable.',
      priority: 'urgent',
      author: adminUser._id,
      audience: { type: 'all', classes: [] },
      isPinned: true,
    },
    {
      title: 'CS-3A Operating Systems Lab Submission',
      body: 'Please submit your CPU scheduling simulation before Friday 5 PM. Viva follows in Monday lab.',
      priority: 'important',
      author: teacher1User._id,
      audience: { type: 'class', classes: [cs3a._id] },
    },
    {
      title: 'Annual Tech Symposium & Parent Open House',
      body: 'Parents are warmly invited to the department project showcase this Saturday from 10:00 AM in the Auditorium.',
      priority: 'normal',
      author: adminUser._id,
      audience: { type: 'parents', classes: [] },
    },
  ]);

  // Assignments + Submissions
  const [a1, a2, a3] = await Assignment.create([
    {
      title: 'Binary Search Tree Balancing Lab',
      description: 'Implement AVL rotations and compare insertion latency against unbalanced BSTs.',
      subject: subDs._id,
      class: cs3a._id,
      teacher: t1._id,
      dueDate: daysFromNow(4),
      maxMarks: 30,
      rubric: [
        { criterion: 'Correctness of rotations', points: 15 },
        { criterion: 'Benchmark report', points: 10 },
        { criterion: 'Code clarity', points: 5 },
      ],
    },
    {
      title: 'CPU Scheduling Simulator (RR & SJF)',
      description: 'Simulate Round Robin and Shortest Job First with waiting/turnaround metrics.',
      subject: subOs._id,
      class: cs3a._id,
      teacher: t1._id,
      dueDate: daysFromNow(2),
      maxMarks: 25,
    },
    {
      title: 'ER Diagram & 3NF Normalization',
      description: 'Design a normalized schema for a hospital appointment system.',
      subject: subDb._id,
      class: cs3a._id,
      teacher: t2._id,
      dueDate: daysAgo(3),
      maxMarks: 20,
    },
  ]);

  await Submission.create([
    {
      assignment: a2._id,
      student: s1._id,
      text: 'Implemented RR (quantum=4) and SJF in C++ with Gantt chart output.',
      submittedAt: daysAgo(1),
      status: 'submitted',
    },
    {
      assignment: a3._id,
      student: s1._id,
      text: 'Attached normalized 3NF schema and functional dependencies.',
      submittedAt: daysAgo(4),
      marks: 18,
      feedback: 'Clean 3NF decomposition; add composite index note.',
      gradedBy: teacher2User._id,
      gradedAt: daysAgo(2),
      status: 'graded',
    },
  ]);

  // Grades across 2 terms (for trend chart)
  await Grade.create([
    { student: s1._id, subject: subDs._id, term: 'Spring 2026', assessmentType: 'final', title: 'Sem 2 Programming Final', marksObtained: 78, maxMarks: 100, enteredBy: teacher1User._id },
    { student: s1._id, subject: subDs._id, term: 'Fall 2026', assessmentType: 'mid-term', title: 'Mid-Term Exam', marksObtained: 86, maxMarks: 100, enteredBy: teacher1User._id },
    { student: s1._id, subject: subOs._id, term: 'Fall 2026', assessmentType: 'quiz', title: 'Process & Threads Quiz', marksObtained: 18, maxMarks: 20, enteredBy: teacher1User._id },
    { student: s1._id, subject: subDb._id, term: 'Fall 2026', assessmentType: 'assignment', title: 'ER & 3NF Lab', marksObtained: 18, maxMarks: 20, enteredBy: teacher2User._id },
    { student: s3._id, subject: subCn._id, term: 'Fall 2026', assessmentType: 'mid-term', title: 'TCP/IP Mid-Term', marksObtained: 84, maxMarks: 100, enteredBy: teacher1User._id },
  ]);

  await TermResult.create({
    student: s1._id,
    term: 'Fall 2026',
    subjectResults: [
      { subject: subDs._id, total: 86, grade: 'A', teacherComment: 'Consistent analytical work in labs.' },
      { subject: subOs._id, total: 90, grade: 'A+', teacherComment: 'Excellent grasp of concurrency concepts.' },
    ],
    overallAverage: 88,
    overallGrade: 'A',
  });

  // Fees & Payments
  const [catTuition, catExam, catLib, catLab] = await FeeCategory.create([
    { name: 'Tuition Fee', code: 'TUITION', description: 'Semester tuition fee' },
    { name: 'Exam Fee', code: 'EXAM', description: 'University examination fee' },
    { name: 'Library Fee and Fines', code: 'LIBRARY', description: 'Library membership and overdue fines' },
    { name: 'Lab / Practical Fee', code: 'LAB', description: 'Computer & electronics lab consumables' },
  ]);

  await FeeStructure.create({
    course: 'B.Tech CS',
    semester: 3,
    academicYear: '2026-27',
    items: [
      { category: catTuition._id, title: 'Semester 3 Tuition Fee', amount: 45000 },
      { category: catLab._id, title: 'Computing Lab Fee', amount: 3500 },
    ],
    dueDate: daysFromNow(10),
    lateFine: { type: 'perDay', amount: 50, maxCap: 1000 },
    allowPartPayment: true,
  });

  await Concession.create({
    student: s1._id,
    category: catTuition._id,
    type: 'fixed',
    value: 5000,
    reason: 'Academic Merit Scholarship',
    approvedBy: accUser._id,
  });

  const [invPaid, invDue, invOverdue] = await FeeInvoice.create([
    {
      invoiceNo: 'INV-2026-1001',
      student: s1._id,
      academicYear: '2026-27',
      items: [{ category: catTuition._id, title: 'Admission & Registration Fee', amount: 15000, concession: 0 }],
      subtotal: 15000,
      discount: 0,
      fine: 0,
      totalAmount: 15000,
      amountPaid: 15000,
      balance: 0,
      dueDate: daysAgo(20),
      status: 'paid',
      allowPartPayment: false,
      createdBy: accUser._id,
    },
    {
      invoiceNo: 'INV-2026-1002',
      student: s1._id,
      academicYear: '2026-27',
      items: [
        { category: catTuition._id, title: 'Semester 3 Tuition Fee', amount: 45000, concession: 5000 },
        { category: catLab._id, title: 'Computing Lab Fee', amount: 3500, concession: 0 },
      ],
      subtotal: 48500,
      discount: 5000,
      fine: 0,
      totalAmount: 43500,
      amountPaid: 15000,
      balance: 28500,
      dueDate: daysFromNow(6),
      status: 'partial',
      allowPartPayment: true,
      createdBy: accUser._id,
    },
    {
      invoiceNo: 'INV-2026-1003',
      student: s1._id,
      academicYear: '2026-27',
      items: [{ category: catExam._id, title: 'Fall 2026 End-Term Exam Fee', amount: 2500, concession: 0 }],
      subtotal: 2500,
      discount: 0,
      fine: 100,
      totalAmount: 2500,
      amountPaid: 0,
      balance: 2600,
      dueDate: daysAgo(2),
      status: 'overdue',
      allowPartPayment: false,
      createdBy: accUser._id,
    },
    {
      invoiceNo: 'INV-2026-1004',
      student: s3._id,
      academicYear: '2026-27',
      items: [{ category: catTuition._id, title: 'Semester 5 Tuition Fee', amount: 45000, concession: 0 }],
      subtotal: 45000,
      discount: 0,
      fine: 0,
      totalAmount: 45000,
      amountPaid: 0,
      balance: 45000,
      dueDate: daysFromNow(12),
      status: 'unpaid',
      allowPartPayment: true,
      createdBy: accUser._id,
    },
  ]);

  const p1 = await Payment.create({
    invoices: [{ invoice: invPaid._id, amount: 15000 }],
    payer: parentUser._id,
    student: s1._id,
    amount: 15000,
    currency: 'INR',
    mode: 'online',
    gateway: { name: 'simulator', orderId: 'order_demo_1001', paymentId: 'pay_demo_1001', method: 'upi', rawStatus: 'captured' },
    idempotencyKey: 'demo_idem_1001',
    status: 'success',
    paidAt: daysAgo(21),
  });
  const r1 = await Receipt.create({
    receiptNo: 'RCPT-2026-1001',
    payment: p1._id,
    student: s1._id,
    pdfUrl: `/api/v1/payments/${p1._id}/receipt`,
    issuedAt: daysAgo(21),
  });
  p1.receipt = r1._id;
  await p1.save();

  const p2 = await Payment.create({
    invoices: [{ invoice: invDue._id, amount: 15000 }],
    payer: parentUser._id,
    student: s1._id,
    amount: 15000,
    currency: 'INR',
    mode: 'cash',
    idempotencyKey: 'demo_idem_1002',
    status: 'success',
    paidAt: daysAgo(5),
    recordedBy: accUser._id,
    referenceNo: 'CASH-2026-042',
  });
  const r2 = await Receipt.create({
    receiptNo: 'RCPT-2026-1002',
    payment: p2._id,
    student: s1._id,
    pdfUrl: `/api/v1/payments/${p2._id}/receipt`,
    issuedAt: daysAgo(5),
  });
  p2.receipt = r2._id;
  await p2.save();

  // Library catalog (10 books, 20 copies)
  const bookSpecs = [
    { title: 'Operating System Concepts', authors: ['Abraham Silberschatz', 'Peter B. Galvin'], isbn13: '9781119800361', category: 'Computer Science', department: 'Computer Science', publisher: 'Wiley', edition: '10th', year: 2021, tags: ['os', 'kernel', 'concurrency'], recommendedFor: [subOs._id], borrowCount: 42, copies: ['available', 'available', 'issued'] },
    { title: 'Introduction to Algorithms', authors: ['Thomas H. Cormen', 'Charles E. Leiserson'], isbn13: '9780262046305', category: 'Computer Science', department: 'Computer Science', publisher: 'MIT Press', edition: '4th', year: 2022, tags: ['algorithms', 'dsa'], recommendedFor: [subDs._id], borrowCount: 58, copies: ['issued', 'issued'] },
    { title: 'Database System Concepts', authors: ['Abraham Silberschatz', 'Henry F. Korth'], isbn13: '9780078022159', category: 'Computer Science', department: 'Computer Science', publisher: 'McGraw Hill', edition: '7th', year: 2020, tags: ['sql', 'dbms'], recommendedFor: [subDb._id], borrowCount: 31, copies: ['available', 'available'] },
    { title: 'Computer Networking: A Top-Down Approach', authors: ['James F. Kurose', 'Keith W. Ross'], isbn13: '9780136681557', category: 'Computer Science', department: 'Computer Science', publisher: 'Pearson', edition: '8th', year: 2021, tags: ['networks', 'tcp'], recommendedFor: [subCn._id], borrowCount: 27, copies: ['available', 'issued'] },
    { title: 'Clean Code', authors: ['Robert C. Martin'], isbn13: '9780132350884', category: 'Software Engineering', department: 'Computer Science', publisher: 'Prentice Hall', edition: '1st', year: 2008, tags: ['architecture', 'refactoring'], borrowCount: 49, copies: ['available', 'available'] },
    { title: 'Designing Data-Intensive Applications', authors: ['Martin Kleppmann'], isbn13: '9781449373320', category: 'Software Engineering', department: 'Computer Science', publisher: 'O\'Reilly', edition: '1st', year: 2017, tags: ['distributed', 'storage'], borrowCount: 36, copies: ['available', 'issued'] },
    { title: 'Digital Design', authors: ['M. Morris Mano'], isbn13: '9780134549897', category: 'Electronics', department: 'Electronics & Comm.', publisher: 'Pearson', edition: '6th', year: 2018, tags: ['logic', 'verilog'], recommendedFor: [subDl._id], borrowCount: 19, copies: ['available', 'available'] },
    { title: 'Discrete Mathematics and Its Applications', authors: ['Kenneth H. Rosen'], isbn13: '9781259676512', category: 'Mathematics', department: 'General', publisher: 'McGraw Hill', edition: '8th', year: 2019, tags: ['math', 'graphs'], borrowCount: 24, copies: ['available'] },
    { title: 'IEEE Handbook of Computing Reference', authors: ['IEEE Press'], isbn13: '9780470000001', category: 'Reference', department: 'Computer Science', publisher: 'IEEE', edition: '2024', year: 2024, isReferenceOnly: true, borrowCount: 0, copies: ['reference'] },
    { title: 'The Pragmatic Programmer', authors: ['David Thomas', 'Andrew Hunt'], isbn13: '9780135957059', category: 'Software Engineering', department: 'Computer Science', publisher: 'Addison-Wesley', edition: '20th Anniv.', year: 2019, tags: ['craft', 'career'], borrowCount: 33, copies: ['available', 'available'] },
  ];

  const createdBooks = [];
  let copyIdx = 1;
  for (let bIdx = 0; bIdx < bookSpecs.length; bIdx += 1) {
    const spec = bookSpecs[bIdx];
    const totalCopies = spec.copies.length;
    const availableCopies = spec.copies.filter((st) => st === 'available').length;
    const book = await Book.create({
      title: spec.title,
      authors: spec.authors,
      isbn13: spec.isbn13,
      category: spec.category,
      department: spec.department,
      publisher: spec.publisher,
      edition: spec.edition,
      year: spec.year,
      tags: spec.tags || [],
      isReferenceOnly: Boolean(spec.isReferenceOnly),
      recommendedFor: spec.recommendedFor || [],
      borrowCount: spec.borrowCount,
      totalCopies,
      availableCopies,
      description: `${spec.title} (${spec.edition} edition) published by ${spec.publisher}.`,
      addedBy: libUser._id,
    });

    const bookCopies = [];
    for (const st of spec.copies) {
      const code = String(copyIdx).padStart(3, '0');
      const copy = await BookCopy.create({
        book: book._id,
        accessionNo: `ACC-${code}`,
        barcode: `BC-${code}`,
        status: st,
        location: { section: bIdx % 2 === 0 ? 'B' : 'A', rack: String((bIdx % 4) + 1), shelf: String((copyIdx % 3) + 1) },
      });
      bookCopies.push(copy);
      copyIdx += 1;
    }
    createdBooks.push({ book, copies: bookCopies });
  }

  // Loans: s1 has OS issued (due in 9 days) + Clean Code returned; s2 has CLRS overdue; s3 has CLRS issued
  const osIssuedCopy = createdBooks[0].copies.find((c) => c.status === 'issued');
  const clrsCopies = createdBooks[1].copies;
  await BookLoan.create([
    {
      copy: osIssuedCopy._id,
      book: createdBooks[0].book._id,
      student: s1._id,
      issuedBy: libUser._id,
      issuedAt: daysAgo(5),
      dueDate: daysFromNow(9),
      status: 'issued',
    },
    {
      copy: clrsCopies[0]._id,
      book: createdBooks[1].book._id,
      student: s2._id,
      issuedBy: libUser._id,
      issuedAt: daysAgo(18),
      dueDate: daysAgo(4),
      status: 'overdue',
    },
    {
      copy: clrsCopies[1]._id,
      book: createdBooks[1].book._id,
      student: s3._id,
      issuedBy: libUser._id,
      issuedAt: daysAgo(2),
      dueDate: daysFromNow(12),
      status: 'issued',
    },
  ]);

  await BookReservation.create({
    book: createdBooks[1].book._id,
    student: s1._id,
    status: 'waiting',
  });

  await WishlistItem.create({
    student: s1._id,
    book: createdBooks[5].book._id,
  });

  // Messages & Notifications
  await Message.create([
    {
      threadId: `${[String(parentUser._id), String(teacher1User._id)].sort().join(':')}:lab`,
      from: parentUser._id,
      to: teacher1User._id,
      subject: 'Aarav OS Lab Progress',
      body: 'Hello Prof. Kulkarni, just checking if Aarav is on track with the Operating Systems lab?',
      readAt: daysAgo(1),
    },
    {
      threadId: `${[String(parentUser._id), String(teacher1User._id)].sort().join(':')}:lab`,
      from: teacher1User._id,
      to: parentUser._id,
      subject: 'Aarav OS Lab Progress',
      body: 'Yes! He scored 18/20 in the recent quiz and already submitted the CPU scheduling simulator.',
    },
  ]);

  await Notification.create([
    {
      user: s1User._id,
      type: 'assignment_graded',
      title: 'Assignment Graded',
      body: 'ER Diagram & 3NF Normalization graded: 18/20',
      link: '/student/assignments',
    },
    {
      user: parentUser._id,
      type: 'fee_due',
      title: 'Fee Due Reminder',
      body: 'Invoice INV-2026-1003 (INR 2,600) is overdue. Please review and pay online.',
      link: '/fees',
    },
    {
      user: teacher1User._id,
      type: 'assignment_submitted',
      title: 'New Assignment Submission',
      body: 'Aarav Sharma submitted "CPU Scheduling Simulator (RR & SJF)".',
      link: '/teacher/assignments',
    },
  ]);

  return { skipped: false };
}

module.exports = { seedDemoData };
