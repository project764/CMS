require('./setup');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const { createApp } = require('../src/app');
const {
  User,
  Department,
  Class,
  Subject,
  Teacher,
  Student,
  Parent,
  CourseAssignment,
  AttendanceSession,
  Notification,
  AuditLog,
} = require('../src/models');

describe('Attendance, Announcements, Assignments, Grades & Report Cards', () => {
  const app = createApp();

  async function seedAcademicsFixture() {
    const hash = await bcrypt.hash('Password@123', 4);
    const dept = await Department.create({ name: 'Computer Science', code: 'CS' });
    const cls = await Class.create({
      name: 'CS-3A',
      course: 'B.Tech CS',
      semester: 3,
      section: 'A',
      academicYear: '2026-27',
      department: dept._id,
    });
    const subject = await Subject.create({
      name: 'Operating Systems',
      code: 'CS302',
      department: dept._id,
      credits: 4,
    });

    const [adminUser, teacherUser, studentUser, parentUser, unlinkedParentUser] = await User.create([
      { name: 'Admin', email: 'admin@h.edu', passwordHash: hash, role: 'admin' },
      { name: 'Teacher', email: 'teacher@h.edu', passwordHash: hash, role: 'teacher' },
      { name: 'Student', email: 'student@h.edu', passwordHash: hash, role: 'student' },
      { name: 'Parent', email: 'parent@h.edu', passwordHash: hash, role: 'parent' },
      { name: 'Other Parent', email: 'otherparent@h.edu', passwordHash: hash, role: 'parent' },
    ]);

    const teacher = await Teacher.create({
      user: teacherUser._id,
      employeeId: 'EMP01',
      department: dept._id,
      subjects: [subject._id],
    });
    const student = await Student.create({
      user: studentUser._id,
      rollNo: 'CS24001',
      class: cls._id,
      department: dept._id,
      semester: 3,
      admissionYear: 2024,
    });
    const parent = await Parent.create({ user: parentUser._id, children: [student._id], relation: 'Father' });
    await Parent.create({ user: unlinkedParentUser._id, children: [], relation: 'Mother' });
    student.parents = [parent._id];
    await student.save();
    cls.students = [student._id];
    await cls.save();

    await CourseAssignment.create({ teacher: teacher._id, subject: subject._id, class: cls._id });

    const login = async (email) =>
      (await request(app).post('/api/v1/auth/login').send({ email, password: 'Password@123' })).body.data
        .accessToken;

    return {
      dept,
      cls,
      subject,
      teacher,
      student,
      parentUser,
      tokens: {
        admin: await login('admin@h.edu'),
        teacher: await login('teacher@h.edu'),
        student: await login('student@h.edu'),
        parent: await login('parent@h.edu'),
        unlinkedParent: await login('otherparent@h.edu'),
      },
    };
  }

  test('attendance roster, submit, absent parent alert, 24h edit lock, and CSV export', async () => {
    const f = await seedAcademicsFixture();
    const todayStr = new Date().toISOString().slice(0, 10);

    const rosterRes = await request(app)
      .get(`/api/v1/attendance/sessions/new?class=${f.cls._id}&subject=${f.subject._id}&date=${todayStr}`)
      .set('Authorization', `Bearer ${f.tokens.teacher}`);
    expect(rosterRes.status).toBe(200);
    expect(rosterRes.body.data.students.length).toBe(1);

    const submitRes = await request(app)
      .post('/api/v1/attendance/sessions')
      .set('Authorization', `Bearer ${f.tokens.teacher}`)
      .send({
        classId: String(f.cls._id),
        subjectId: String(f.subject._id),
        date: todayStr,
        period: 1,
        records: [{ student: String(f.student._id), status: 'absent', remark: 'Sick' }],
      });
    expect(submitRes.status).toBe(201);
    const sessionId = submitRes.body.data._id;

    // Duplicate session rejected
    const dupRes = await request(app)
      .post('/api/v1/attendance/sessions')
      .set('Authorization', `Bearer ${f.tokens.teacher}`)
      .send({
        classId: String(f.cls._id),
        subjectId: String(f.subject._id),
        date: todayStr,
        period: 1,
        records: [{ student: String(f.student._id), status: 'present' }],
      });
    expect(dupRes.status).toBe(409);

    // Linked parent gets absent notification
    const alerts = await Notification.find({ user: f.parentUser._id, type: 'attendance_absent' });
    expect(alerts.length).toBe(1);

    // Unlinked parent blocked (403)
    const unlinkedRes = await request(app)
      .get(`/api/v1/attendance/student/${f.student._id}`)
      .set('Authorization', `Bearer ${f.tokens.unlinkedParent}`);
    expect(unlinkedRes.status).toBe(403);

    // Simulate >24h old session -> teacher blocked, admin allowed
    await AttendanceSession.findByIdAndUpdate(
      sessionId,
      {
        createdAt: new Date(Date.now() - 25 * 60 * 60 * 1000),
        lockedAt: new Date(Date.now() - 60 * 1000),
      },
      { timestamps: false }
    );
    const expiredEdit = await request(app)
      .put(`/api/v1/attendance/sessions/${sessionId}`)
      .set('Authorization', `Bearer ${f.tokens.teacher}`)
      .send({ records: [{ student: String(f.student._id), status: 'present' }] });
    expect(expiredEdit.status).toBe(403);

    const adminOverride = await request(app)
      .put(`/api/v1/attendance/sessions/${sessionId}`)
      .set('Authorization', `Bearer ${f.tokens.admin}`)
      .send({ records: [{ student: String(f.student._id), status: 'present' }] });
    expect(adminOverride.status).toBe(200);

    const csvRes = await request(app)
      .get(`/api/v1/attendance/class/${f.cls._id}?format=csv`)
      .set('Authorization', `Bearer ${f.tokens.teacher}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.text).toContain('CS24001');
  });

  test('announcements, assignments, submissions, grades audit log, and report card', async () => {
    const f = await seedAcademicsFixture();

    const annRes = await request(app)
      .post('/api/v1/announcements')
      .set('Authorization', `Bearer ${f.tokens.teacher}`)
      .send({
        title: 'Lab tomorrow',
        body: 'Bring laptops',
        priority: 'important',
        audience: { type: 'class', classes: [String(f.cls._id)] },
      });
    expect(annRes.status).toBe(201);

    const studentAnns = await request(app)
      .get('/api/v1/announcements')
      .set('Authorization', `Bearer ${f.tokens.student}`);
    expect(studentAnns.status).toBe(200);
    expect(studentAnns.body.data.length).toBe(1);

    // Assignment due yesterday -> submission marked isLate = true
    const pastDue = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const asgRes = await request(app)
      .post('/api/v1/assignments')
      .set('Authorization', `Bearer ${f.tokens.teacher}`)
      .send({
        title: 'Process Scheduling',
        description: 'Implement RR',
        subjectId: String(f.subject._id),
        classId: String(f.cls._id),
        dueDate: pastDue,
        maxMarks: 25,
      });
    expect(asgRes.status).toBe(201);
    const assignmentId = asgRes.body.data._id;

    const subRes = await request(app)
      .post(`/api/v1/assignments/${assignmentId}/submissions`)
      .set('Authorization', `Bearer ${f.tokens.student}`)
      .send({ text: 'My solution link and notes' });
    expect(subRes.status).toBe(201);
    expect(subRes.body.data.isLate).toBe(true);

    const gradeSubRes = await request(app)
      .patch(`/api/v1/submissions/${subRes.body.data._id}/grade`)
      .set('Authorization', `Bearer ${f.tokens.teacher}`)
      .send({ marks: 22, feedback: 'Good implementation' });
    expect(gradeSubRes.status).toBe(200);
    expect(gradeSubRes.body.data.status).toBe('graded');

    // Grade entry + edit audit log
    const gradeRes = await request(app)
      .post('/api/v1/grades')
      .set('Authorization', `Bearer ${f.tokens.teacher}`)
      .send({
        studentId: String(f.student._id),
        subjectId: String(f.subject._id),
        term: 'Fall 2026',
        assessmentType: 'mid-term',
        title: 'Midterm Exam',
        marksObtained: 82,
        maxMarks: 100,
      });
    expect(gradeRes.status).toBe(201);

    const editGradeRes = await request(app)
      .put(`/api/v1/grades/${gradeRes.body.data._id}`)
      .set('Authorization', `Bearer ${f.tokens.teacher}`)
      .send({ marksObtained: 86, remarks: 'Re-totaled' });
    expect(editGradeRes.status).toBe(200);

    const audits = await AuditLog.find({ entity: 'Grade', entityId: gradeRes.body.data._id });
    expect(audits.length).toBe(1);
    expect(audits[0].before.marksObtained).toBe(82);
    expect(audits[0].after.marksObtained).toBe(86);

    const rcRes = await request(app)
      .get(`/api/v1/report-card/student/${f.student._id}?term=Fall%202026`)
      .set('Authorization', `Bearer ${f.tokens.parent}`);
    expect(rcRes.status).toBe(200);
    expect(rcRes.body.data.overallAverage).toBe(86);
    expect(rcRes.body.data.overallGrade).toBe('A');
  });
});
