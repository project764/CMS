require('./setup');
const crypto = require('crypto');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const { createApp } = require('../src/app');
const { User, Department, Class, Student, Parent, AuditLog, FeeInvoice, Notification } = require('../src/models');

describe('Fees, Online/Offline Payments, Webhooks, PDF Receipts & Reports', () => {
  const app = createApp();

  async function seedFinanceFixture() {
    const hash = await bcrypt.hash('Password@123', 4);
    const dept = await Department.create({ name: 'CS', code: 'CS' });
    const cls = await Class.create({
      name: 'CS-3A',
      course: 'B.Tech CS',
      semester: 3,
      section: 'A',
      academicYear: '2026-27',
    });

    const [accountsUser, teacherUser, studentUser, parentUser] = await User.create([
      { name: 'Accounts', email: 'acc@h.edu', passwordHash: hash, role: 'accounts' },
      { name: 'Teacher', email: 't@h.edu', passwordHash: hash, role: 'teacher' },
      { name: 'Student', email: 's@h.edu', passwordHash: hash, role: 'student' },
      { name: 'Parent', email: 'p@h.edu', passwordHash: hash, role: 'parent' },
    ]);

    const student = await Student.create({
      user: studentUser._id,
      rollNo: 'CS24001',
      class: cls._id,
      department: dept._id,
      semester: 3,
      admissionYear: 2024,
    });
    const parent = await Parent.create({ user: parentUser._id, children: [student._id], relation: 'Father' });
    student.parents = [parent._id];
    await student.save();

    const login = async (email) =>
      (await request(app).post('/api/v1/auth/login').send({ email, password: 'Password@123' })).body.data
        .accessToken;

    return {
      cls,
      student,
      accountsUser,
      tokens: {
        accounts: await login('acc@h.edu'),
        teacher: await login('t@h.edu'),
        student: await login('s@h.edu'),
        parent: await login('p@h.edu'),
      },
    };
  }

  test('fee structure, bulk invoices, server-side order, idempotency, signed webhook, PDF receipt, refund & reports', async () => {
    const f = await seedFinanceFixture();

    // Teacher has zero access to fees
    const teacherRes = await request(app)
      .get('/api/v1/fees/invoices')
      .set('Authorization', `Bearer ${f.tokens.teacher}`);
    expect(teacherRes.status).toBe(403);

    // Create category & structure
    const catRes = await request(app)
      .post('/api/v1/fees/categories')
      .set('Authorization', `Bearer ${f.tokens.accounts}`)
      .send({ name: 'Tuition Fee', code: 'TUITION' });
    expect(catRes.status).toBe(201);

    const structRes = await request(app)
      .post('/api/v1/fees/structures')
      .set('Authorization', `Bearer ${f.tokens.accounts}`)
      .send({
        course: 'B.Tech CS',
        semester: 3,
        academicYear: '2026-27',
        items: [{ category: catRes.body.data._id, title: 'Sem 3 Tuition', amount: 50000 }],
        dueDate: new Date(Date.now() + 7 * 86400000).toISOString(),
        allowPartPayment: true,
      });
    expect(structRes.status).toBe(201);

    // Concession of 5000 fixed
    const concRes = await request(app)
      .post('/api/v1/fees/concessions')
      .set('Authorization', `Bearer ${f.tokens.accounts}`)
      .send({
        studentId: String(f.student._id),
        category: catRes.body.data._id,
        type: 'fixed',
        value: 5000,
        reason: 'Merit scholarship',
      });
    expect(concRes.status).toBe(201);

    // Bulk generate invoices for class
    const genRes = await request(app)
      .post('/api/v1/fees/invoices/generate')
      .set('Authorization', `Bearer ${f.tokens.accounts}`)
      .send({ structureId: structRes.body.data._id, classId: String(f.cls._id) });
    expect(genRes.status).toBe(201);
    expect(genRes.body.data.generatedCount).toBe(1);

    const invList = await request(app)
      .get(`/api/v1/fees/invoices?student=${f.student._id}`)
      .set('Authorization', `Bearer ${f.tokens.parent}`);
    expect(invList.status).toBe(200);
    const inv = invList.body.data[0];
    expect(inv.totalAmount).toBe(45000);
    expect(inv.balance).toBe(45000);

    // Create order with idempotency key (even if client omits or tries invalid amount, server computes)
    const orderRes1 = await request(app)
      .post('/api/v1/payments/orders')
      .set('Authorization', `Bearer ${f.tokens.parent}`)
      .send({
        invoices: [{ invoiceId: inv._id, amount: 20000 }],
        idempotencyKey: 'idem-pay-1',
      });
    expect(orderRes1.status).toBe(201);
    expect(orderRes1.body.data.payment.amount).toBe(20000);

    // Same idempotencyKey returns existing payment without creating duplicate
    const orderRes2 = await request(app)
      .post('/api/v1/payments/orders')
      .set('Authorization', `Bearer ${f.tokens.parent}`)
      .send({
        invoices: [{ invoiceId: inv._id, amount: 20000 }],
        idempotencyKey: 'idem-pay-1',
      });
    expect(orderRes2.status).toBe(200);
    expect(orderRes2.body.data.payment._id).toBe(orderRes1.body.data.payment._id);

    const orderId = orderRes1.body.data.order.id;

    // Invalid webhook signature rejected
    const webhookBody = JSON.stringify({
      eventId: 'evt_1',
      event: 'payment.captured',
      payload: { orderId, paymentId: 'pay_sim_1', method: 'upi' },
    });
    const badSig = await request(app)
      .post('/api/v1/payments/webhook')
      .set('x-razorpay-signature', 'bad_sig')
      .set('Content-Type', 'application/json')
      .send(webhookBody);
    expect(badSig.status).toBe(401);

    // Valid signed webhook settles partial payment
    const validSig = crypto
      .createHmac('sha256', 'test_webhook_secret')
      .update(webhookBody)
      .digest('hex');
    const okWebhook = await request(app)
      .post('/api/v1/payments/webhook')
      .set('x-razorpay-signature', validSig)
      .set('Content-Type', 'application/json')
      .send(webhookBody);
    expect(okWebhook.status).toBe(200);

    // Duplicate webhook with same eventId is idempotent
    const dupWebhook = await request(app)
      .post('/api/v1/payments/webhook')
      .set('x-razorpay-signature', validSig)
      .set('Content-Type', 'application/json')
      .send(webhookBody);
    expect(dupWebhook.status).toBe(200);

    const updatedInv = await FeeInvoice.findById(inv._id);
    expect(updatedInv.amountPaid).toBe(20000);
    expect(updatedInv.balance).toBe(25000);
    expect(updatedInv.status).toBe('partial');

    // PDF receipt download
    const pdfRes = await request(app)
      .get(`/api/v1/payments/${orderRes1.body.data.payment._id}/receipt`)
      .set('Authorization', `Bearer ${f.tokens.parent}`);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');

    // Offline payment settles remaining 25000
    const offRes = await request(app)
      .post('/api/v1/payments/offline')
      .set('Authorization', `Bearer ${f.tokens.accounts}`)
      .send({
        invoiceId: inv._id,
        amount: 25000,
        mode: 'cash',
        referenceNo: 'CASH-88',
      });
    expect(offRes.status).toBe(201);
    const paidInv = await FeeInvoice.findById(inv._id);
    expect(paidInv.status).toBe('paid');
    expect(paidInv.balance).toBe(0);

    // Refund partial amount on online payment (audit logged)
    const refRes = await request(app)
      .post(`/api/v1/payments/${orderRes1.body.data.payment._id}/refund`)
      .set('Authorization', `Bearer ${f.tokens.accounts}`)
      .send({ amount: 5000, reason: 'Excess lab adjustment' });
    expect(refRes.status).toBe(201);

    const audits = await AuditLog.find({ action: 'PAYMENT_REFUNDED' });
    expect(audits.length).toBe(1);

    // Collection report CSV
    const repRes = await request(app)
      .get('/api/v1/reports/fees/collection?format=csv')
      .set('Authorization', `Bearer ${f.tokens.accounts}`);
    expect(repRes.status).toBe(200);
    expect(repRes.text).toContain('CASH-88');
  });

  test('admin adding new student auto-creates fee invoice, notifies accounts, and accounts can edit fee record', async () => {
    const hash = await bcrypt.hash('Password@123', 4);
    const dept = await Department.create({ name: 'CS', code: 'CS' });
    const cls = await Class.create({
      name: 'CS-3A',
      course: 'B.Tech CS',
      semester: 3,
      section: 'A',
      academicYear: '2026-27',
    });

    const [adminUser, accUser] = await User.create([
      { name: 'Admin', email: 'admin2@campusone.edu', passwordHash: hash, role: 'admin' },
      { name: 'Accounts', email: 'acc2@campusone.edu', passwordHash: hash, role: 'accounts' },
    ]);

    const login = async (email) =>
      (await request(app).post('/api/v1/auth/login').send({ email, password: 'Password@123' })).body.data
        .accessToken;

    const adminToken = await login('admin2@campusone.edu');
    const accToken = await login('acc2@campusone.edu');

    const catRes = await request(app)
      .post('/api/v1/fees/categories')
      .set('Authorization', `Bearer ${accToken}`)
      .send({ name: 'Tuition Fee', code: 'TUITION' });
    await request(app)
      .post('/api/v1/fees/structures')
      .set('Authorization', `Bearer ${accToken}`)
      .send({
        course: 'B.Tech CS',
        semester: 3,
        academicYear: '2026-27',
        items: [{ category: catRes.body.data._id, title: 'Sem 3 Tuition', amount: 40000 }],
        dueDate: new Date(Date.now() + 14 * 86400000).toISOString(),
        allowPartPayment: true,
      });

    // Admin creates a new student
    const createStudent = await request(app)
      .post('/api/v1/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Neha Verma',
        email: 'neha@campusone.edu',
        role: 'student',
        rollNo: 'CS24099',
        classId: String(cls._id),
        department: String(dept._id),
        semester: 3,
        admissionYear: 2024,
      });
    expect(createStudent.status).toBe(201);
    const newStudentId = createStudent.body.data.profile._id;

    // Accounts receives notification + sees student in /fees/students + invoice auto-generated
    const notifs = await Notification.find({ user: accUser._id, type: 'student_enrolled' });
    expect(notifs.length).toBe(1);

    const studentsRes = await request(app)
      .get('/api/v1/fees/students')
      .set('Authorization', `Bearer ${accToken}`);
    expect(studentsRes.status).toBe(200);
    expect(studentsRes.body.data.some((s) => String(s._id) === String(newStudentId))).toBe(true);

    const invRes = await request(app)
      .get(`/api/v1/fees/invoices?student=${newStudentId}`)
      .set('Authorization', `Bearer ${accToken}`);
    expect(invRes.status).toBe(200);
    expect(invRes.body.data.length).toBe(1);
    const invId = invRes.body.data[0]._id;
    expect(invRes.body.data[0].totalAmount).toBe(40000);

    // Accounts edits fee record (updates subtotal, discount, fine, and reason)
    const editRes = await request(app)
      .patch(`/api/v1/fees/invoices/${invId}`)
      .set('Authorization', `Bearer ${accToken}`)
      .send({
        subtotal: 42000,
        discount: 2000,
        fine: 500,
        reason: 'Updated lab fee + scholarship discount',
      });
    expect(editRes.status).toBe(200);
    expect(editRes.body.data.totalAmount).toBe(40000);
    expect(editRes.body.data.balance).toBe(40500);
  });
});
