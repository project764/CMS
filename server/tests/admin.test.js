require('./setup');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const { createApp } = require('../src/app');
const { User, Student, Parent } = require('../src/models');

describe('Admin Setup, CSV Import, Parent Linking & Timetable', () => {
  const app = createApp();

  async function loginAs(role = 'admin', email = `${role}@campusone.edu`) {
    const passwordHash = await bcrypt.hash('Password@123', 4);
    await User.create({ name: `Test ${role}`, email, passwordHash, role, isActive: true });
    const res = await request(app).post('/api/v1/auth/login').send({ email, password: 'Password@123' });
    return res.body.data.accessToken;
  }

  test('non-admin receives 403 on admin endpoints', async () => {
    const token = await loginAs('student');
    const res = await request(app).get('/api/v1/admin/users').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  test('admin manages academic structure, links parent to student, builds timetable, and imports CSV', async () => {
    const adminToken = await loginAs('admin');

    const deptRes = await request(app)
      .post('/api/v1/admin/departments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Computer Science', code: 'CS' });
    expect(deptRes.status).toBe(201);
    const deptId = deptRes.body.data._id;

    const classRes = await request(app)
      .post('/api/v1/admin/classes')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'CS-3A',
        course: 'B.Tech CS',
        semester: 3,
        section: 'A',
        academicYear: '2026-27',
        department: deptId,
      });
    expect(classRes.status).toBe(201);
    const classId = classRes.body.data._id;

    const subRes = await request(app)
      .post('/api/v1/admin/subjects')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Operating Systems', code: 'CS302', department: deptId, credits: 4 });
    expect(subRes.status).toBe(201);
    const subjectId = subRes.body.data._id;

    const teacherRes = await request(app)
      .post('/api/v1/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Prof. Kulkarni',
        email: 'kulkarni@campusone.edu',
        role: 'teacher',
        employeeId: 'EMP100',
        department: deptId,
      });
    expect(teacherRes.status).toBe(201);
    expect(teacherRes.body.data.user.mustChangePassword).toBe(true);
    const teacherId = teacherRes.body.data.profile._id;

    const studentRes = await request(app)
      .post('/api/v1/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Aarav Sharma',
        email: 'aarav@campusone.edu',
        role: 'student',
        rollNo: 'CS24001',
        classId,
        department: deptId,
        semester: 3,
        admissionYear: 2024,
      });
    expect(studentRes.status).toBe(201);
    const studentId = studentRes.body.data.profile._id;

    const parentRes = await request(app)
      .post('/api/v1/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Vikram Sharma',
        email: 'vikram@campusone.edu',
        role: 'parent',
        relation: 'Father',
      });
    expect(parentRes.status).toBe(201);
    const parentId = parentRes.body.data.profile._id;

    const linkRes = await request(app)
      .post('/api/v1/admin/parent-links')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ parentId, studentId });
    expect(linkRes.status).toBe(200);

    const updatedParent = await Parent.findById(parentId);
    const updatedStudent = await Student.findById(studentId);
    expect(updatedParent.children.map(String)).toContain(String(studentId));
    expect(updatedStudent.parents.map(String)).toContain(String(parentId));

    const assignRes = await request(app)
      .post('/api/v1/admin/course-assignments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ teacherId, subjectId, classId });
    expect(assignRes.status).toBe(201);

    const ttRes = await request(app)
      .post('/api/v1/admin/timetable')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        classId,
        subjectId,
        teacherId,
        dayOfWeek: 1,
        period: 1,
        startTime: '09:00',
        endTime: '10:00',
        room: 'LH-201',
      });
    expect(ttRes.status).toBe(201);

    const viewTt = await request(app)
      .get(`/api/v1/timetable?class=${classId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(viewTt.status).toBe(200);
    expect(viewTt.body.data.length).toBe(1);

    const editTt = await request(app)
      .put(`/api/v1/admin/timetable/${ttRes.body.data._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        classId,
        subjectId,
        teacherId,
        dayOfWeek: 2,
        period: 2,
        startTime: '10:15',
        endTime: '11:15',
        room: 'LH-305',
      });
    expect(editTt.status).toBe(200);
    expect(editTt.body.data.room).toBe('LH-305');
    expect(editTt.body.data.dayOfWeek).toBe(2);

    const csv = [
      'name,email,role,rollNo,classId,department,semester,admissionYear',
      `Diya Patel,diya@campusone.edu,student,CS24002,${classId},${deptId},3,2024`,
    ].join('\n');

    const importRes = await request(app)
      .post('/api/v1/admin/users/import')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ csv });
    expect(importRes.status).toBe(200);
    expect(importRes.body.data.created).toBe(1);
  });
});
