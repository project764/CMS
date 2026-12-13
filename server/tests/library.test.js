require('./setup');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const { createApp } = require('../src/app');
const { User, Department, Class, Student, BookLoan, FeeInvoice, Notification } = require('../src/models');

describe('Library Catalog, Real-Time Availability, Circulation, Reservations & Fines', () => {
  const app = createApp();

  async function seedLibraryFixture() {
    const hash = await bcrypt.hash('Password@123', 4);
    const dept = await Department.create({ name: 'Computer Science', code: 'CS' });
    const cls = await Class.create({
      name: 'CS-3A',
      course: 'B.Tech CS',
      semester: 3,
      section: 'A',
      academicYear: '2026-27',
    });

    const [libUser, s1User, s2User] = await User.create([
      { name: 'Kavita Joshi', email: 'lib@h.edu', passwordHash: hash, role: 'librarian' },
      { name: 'Aarav', email: 's1@h.edu', passwordHash: hash, role: 'student' },
      { name: 'Diya', email: 's2@h.edu', passwordHash: hash, role: 'student' },
    ]);

    const s1 = await Student.create({
      user: s1User._id,
      rollNo: 'CS24001',
      class: cls._id,
      department: dept._id,
      semester: 3,
      admissionYear: 2024,
    });
    const s2 = await Student.create({
      user: s2User._id,
      rollNo: 'CS24002',
      class: cls._id,
      department: dept._id,
      semester: 3,
      admissionYear: 2024,
    });

    const login = async (email) =>
      (await request(app).post('/api/v1/auth/login').send({ email, password: 'Password@123' })).body.data
        .accessToken;

    return {
      s1,
      s2,
      s2User,
      tokens: {
        librarian: await login('lib@h.edu'),
        s1: await login('s1@h.edu'),
        s2: await login('s2@h.edu'),
      },
    };
  }

  test('catalog search, issue, reserve queue handoff, overdue fine invoice, renew limit & CSV import', async () => {
    const f = await seedLibraryFixture();

    // Create book & 1 physical copy
    const bookRes = await request(app)
      .post('/api/v1/library/books')
      .set('Authorization', `Bearer ${f.tokens.librarian}`)
      .send({
        title: 'Operating System Concepts',
        authors: ['Abraham Silberschatz'],
        isbn13: '9781119800361',
        category: 'Computer Science',
        department: 'Computer Science',
      });
    expect(bookRes.status).toBe(201);
    const bookId = bookRes.body.data._id;

    const copyRes = await request(app)
      .post(`/api/v1/library/books/${bookId}/copies`)
      .set('Authorization', `Bearer ${f.tokens.librarian}`)
      .send({
        accessionNo: 'ACC-101',
        barcode: 'BC-101',
        location: { section: 'B', rack: '4', shelf: '2' },
      });
    expect(copyRes.status).toBe(201);

    // Search shows available: 1 of 1
    const search1 = await request(app)
      .get('/api/v1/library/books?q=Operatng')
      .set('Authorization', `Bearer ${f.tokens.s1}`);
    expect(search1.status).toBe(200);
    expect(search1.body.data.length).toBe(1);
    expect(search1.body.data[0].availableCopies).toBe(1);
    expect(search1.body.data[0].availabilityStatus).toBe('available');

    // Issue copy to Student 1
    const issueRes = await request(app)
      .post('/api/v1/library/loans')
      .set('Authorization', `Bearer ${f.tokens.librarian}`)
      .send({ rollNo: 'CS24001', barcode: 'BC-101' });
    expect(issueRes.status).toBe(201);
    const loanId = issueRes.body.data._id;

    // Live availability immediately flips to all_issued with expectedReturnDate
    const detailRes = await request(app)
      .get(`/api/v1/library/books/${bookId}`)
      .set('Authorization', `Bearer ${f.tokens.s2}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.availableCopies).toBe(0);
    expect(detailRes.body.data.availabilityStatus).toBe('all_issued');
    expect(detailRes.body.data.expectedReturnDate).toBeTruthy();

    // Student 1 renews once (succeeds), second time fails
    const renew1 = await request(app)
      .post(`/api/v1/library/loans/${loanId}/renew`)
      .set('Authorization', `Bearer ${f.tokens.s1}`);
    expect(renew1.status).toBe(200);
    const renew2 = await request(app)
      .post(`/api/v1/library/loans/${loanId}/renew`)
      .set('Authorization', `Bearer ${f.tokens.s1}`);
    expect(renew2.status).toBe(400);

    // Student 2 reserves the book
    const resvRes = await request(app)
      .post(`/api/v1/library/books/${bookId}/reserve`)
      .set('Authorization', `Bearer ${f.tokens.s2}`);
    expect(resvRes.status).toBe(201);

    // Simulate loan 10 days overdue
    await BookLoan.findByIdAndUpdate(loanId, {
      dueDate: new Date(Date.now() - 10 * 86400000),
    });

    // Librarian returns copy -> fine invoice created for s1 AND copy held for s2 reservation
    const returnRes = await request(app)
      .post(`/api/v1/library/loans/${loanId}/return`)
      .set('Authorization', `Bearer ${f.tokens.librarian}`);
    expect(returnRes.status).toBe(200);
    expect(returnRes.body.data.fineAmount).toBe(20);
    expect(returnRes.body.data.assignedReservation).toBeTruthy();

    const fineInvoices = await FeeInvoice.find({ student: f.s1._id });
    expect(fineInvoices.length).toBe(1);
    expect(fineInvoices[0].totalAmount).toBe(20);

    const readyAlerts = await Notification.find({ user: f.s2User._id, type: 'library_reservation_ready' });
    expect(readyAlerts.length).toBe(1);

    // Bulk CSV import
    const csv = [
      'title,authors,isbn13,category,department,copies,section,rack,shelf',
      'Clean Code,Robert Martin,9780132350884,Computer Science,Computer Science,2,A,1,3',
    ].join('\n');
    const impRes = await request(app)
      .post('/api/v1/library/books/import')
      .set('Authorization', `Bearer ${f.tokens.librarian}`)
      .send({ csv });
    expect(impRes.status).toBe(200);
    expect(impRes.body.data.importedTitles).toBe(1);

    // CSV report
    const repRes = await request(app)
      .get('/api/v1/library/reports/fines?format=csv')
      .set('Authorization', `Bearer ${f.tokens.librarian}`);
    expect(repRes.status).toBe(200);
    expect(repRes.text).toContain('CS24001');
  });
});
