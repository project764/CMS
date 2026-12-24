require('./setup');
const mongoose = require('mongoose');
const {
  User,
  Student,
  Department,
  Class,
  Subject,
  Teacher,
  AttendanceSession,
  Assignment,
  Submission,
  FeeInvoice,
  Payment,
  Book,
  BookCopy,
} = require('../src/models');

describe('Mongoose Models & Indexes', () => {
  test('enforces unique indexes across core collections', async () => {
    await User.init();
    await Student.init();
    await AttendanceSession.init();
    await Submission.init();
    await Payment.init();
    await BookCopy.init();

    const u1 = await User.create({
      name: 'Alice',
      email: 'alice@campusone.edu',
      passwordHash: 'hash',
      role: 'student',
    });
    await expect(
      User.create({
        name: 'Alice 2',
        email: 'alice@campusone.edu',
        passwordHash: 'hash',
        role: 'student',
      })
    ).rejects.toThrow();

    const dept = await Department.create({ name: 'Computer Science', code: 'CS' });
    const cls = await Class.create({
      name: 'CS-3A',
      course: 'B.Tech CS',
      semester: 3,
      section: 'A',
      academicYear: '2026-27',
    });
    const subject = await Subject.create({
      name: 'Operating Systems',
      code: 'CS302',
      department: dept._id,
      credits: 4,
    });

    const student = await Student.create({
      user: u1._id,
      rollNo: 'CS24001',
      class: cls._id,
      department: dept._id,
      semester: 3,
      admissionYear: 2024,
    });

    const tUser = await User.create({
      name: 'Prof Bob',
      email: 'bob@campusone.edu',
      passwordHash: 'hash',
      role: 'teacher',
    });
    const teacher = await Teacher.create({
      user: tUser._id,
      employeeId: 'EMP01',
      department: dept._id,
    });

    const today = new Date('2026-12-13T00:00:00.000Z');
    await AttendanceSession.create({
      class: cls._id,
      subject: subject._id,
      teacher: teacher._id,
      date: today,
      period: 1,
      records: [{ student: student._id, status: 'present' }],
    });
    await expect(
      AttendanceSession.create({
        class: cls._id,
        subject: subject._id,
        teacher: teacher._id,
        date: today,
        period: 1,
        records: [],
      })
    ).rejects.toThrow();

    const assignment = await Assignment.create({
      title: 'Lab 1',
      subject: subject._id,
      class: cls._id,
      teacher: teacher._id,
      dueDate: new Date('2026-12-20T00:00:00.000Z'),
      maxMarks: 20,
    });
    await Submission.create({ assignment: assignment._id, student: student._id, text: 'Done' });
    await expect(
      Submission.create({ assignment: assignment._id, student: student._id, text: 'Dup' })
    ).rejects.toThrow();

    const inv = await FeeInvoice.create({
      invoiceNo: 'INV-1001',
      student: student._id,
      academicYear: '2026-27',
      items: [{ title: 'Tuition', amount: 10000, concession: 0 }],
      subtotal: 10000,
      totalAmount: 10000,
      balance: 10000,
      dueDate: new Date('2026-12-30T00:00:00.000Z'),
    });

    await Payment.create({
      invoices: [{ invoice: inv._id, amount: 10000 }],
      payer: u1._id,
      student: student._id,
      amount: 10000,
      mode: 'online',
      idempotencyKey: 'idem-1',
    });
    await expect(
      Payment.create({
        invoices: [{ invoice: inv._id, amount: 10000 }],
        payer: u1._id,
        student: student._id,
        amount: 10000,
        mode: 'online',
        idempotencyKey: 'idem-1',
      })
    ).rejects.toThrow();

    const book = await Book.create({
      title: 'Operating System Concepts',
      authors: ['Silberschatz'],
      category: 'Computer Science',
      isbn13: '9781119800361',
      tags: ['os', 'kernel'],
      totalCopies: 1,
      availableCopies: 1,
    });
    await BookCopy.create({
      book: book._id,
      accessionNo: 'ACC-001',
      barcode: 'BC-001',
      status: 'available',
      location: { section: 'B', rack: '4', shelf: '2' },
    });
    await expect(
      BookCopy.create({
        book: book._id,
        accessionNo: 'ACC-002',
        barcode: 'BC-001',
        status: 'available',
      })
    ).rejects.toThrow();

    await Book.init();
    const hits = await Book.find({ $text: { $search: 'Operating System' } });
    expect(hits.length).toBe(1);
    expect(hits[0].title).toBe('Operating System Concepts');
    expect(mongoose.Types.ObjectId.isValid(book._id)).toBe(true);
  });
});
