require('./setup');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const { createApp } = require('../src/app');
const { User, Department, Class, Subject, Teacher, Student, Parent, Notification } = require('../src/models');

describe('Messaging, Notifications & Parent Endpoints', () => {
  const app = createApp();

  test('student/parent messaging, notifications read state, and parent child summary isolation', async () => {
    const hash = await bcrypt.hash('Password@123', 4);
    const dept = await Department.create({ name: 'CS', code: 'CS' });
    const cls = await Class.create({
      name: 'CS-3A',
      course: 'B.Tech CS',
      semester: 3,
      section: 'A',
      academicYear: '2026-27',
    });
    const subject = await Subject.create({ name: 'OS', code: 'CS302', department: dept._id });

    const [tUser, sUser, s2User, pUser] = await User.create([
      { name: 'Prof T', email: 't@h.edu', passwordHash: hash, role: 'teacher' },
      { name: 'Student 1', email: 's1@h.edu', passwordHash: hash, role: 'student' },
      { name: 'Student 2', email: 's2@h.edu', passwordHash: hash, role: 'student' },
      { name: 'Parent 1', email: 'p1@h.edu', passwordHash: hash, role: 'parent' },
    ]);

    await Teacher.create({ user: tUser._id, employeeId: 'E1', department: dept._id, subjects: [subject._id] });
    const s1 = await Student.create({
      user: sUser._id,
      rollNo: 'R1',
      class: cls._id,
      department: dept._id,
      semester: 3,
      admissionYear: 2024,
    });
    const s2 = await Student.create({
      user: s2User._id,
      rollNo: 'R2',
      class: cls._id,
      department: dept._id,
      semester: 3,
      admissionYear: 2024,
    });
    await Parent.create({ user: pUser._id, children: [s1._id], relation: 'Mother' });

    const login = async (email) =>
      (await request(app).post('/api/v1/auth/login').send({ email, password: 'Password@123' })).body.data
        .accessToken;

    const pToken = await login('p1@h.edu');
    const tToken = await login('t@h.edu');

    // Send message from parent to teacher
    const msgRes = await request(app)
      .post('/api/v1/messages')
      .set('Authorization', `Bearer ${pToken}`)
      .send({ to: String(tUser._id), subject: 'Attendance question', body: 'How is R1 doing?' });
    expect(msgRes.status).toBe(201);

    // Teacher lists messages and marks read
    const tMsgs = await request(app).get('/api/v1/messages').set('Authorization', `Bearer ${tToken}`);
    expect(tMsgs.status).toBe(200);
    expect(tMsgs.body.data.length).toBe(1);

    const readMsg = await request(app)
      .patch(`/api/v1/messages/${msgRes.body.data._id}/read`)
      .set('Authorization', `Bearer ${tToken}`);
    expect(readMsg.status).toBe(200);
    expect(readMsg.body.data.readAt).toBeTruthy();

    // Teacher notification created and marked read
    const notifs = await Notification.find({ user: tUser._id });
    expect(notifs.length).toBe(1);
    const notifRes = await request(app)
      .patch(`/api/v1/notifications/${notifs[0]._id}/read`)
      .set('Authorization', `Bearer ${tToken}`);
    expect(notifRes.status).toBe(200);
    expect(notifRes.body.data.readAt).toBeTruthy();

    // Parent children & summary
    const childrenRes = await request(app)
      .get('/api/v1/parent/children')
      .set('Authorization', `Bearer ${pToken}`);
    expect(childrenRes.status).toBe(200);
    expect(childrenRes.body.data.length).toBe(1);

    const summaryRes = await request(app)
      .get(`/api/v1/parent/children/${s1._id}/summary`)
      .set('Authorization', `Bearer ${pToken}`);
    expect(summaryRes.status).toBe(200);

    const forbiddenSummary = await request(app)
      .get(`/api/v1/parent/children/${s2._id}/summary`)
      .set('Authorization', `Bearer ${pToken}`);
    expect(forbiddenSummary.status).toBe(403);
  });
});
