require('./setup');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const { createApp } = require('../src/app');
const { User, Student, Department, Class } = require('../src/models');

describe('Auth, Lockout, Reset, and RBAC', () => {
  const app = createApp();

  async function seedUser(overrides = {}) {
    const passwordHash = await bcrypt.hash('Password@123', 4);
    return User.create({
      name: 'Test User',
      email: 'test@campusone.edu',
      passwordHash,
      role: 'student',
      isActive: true,
      ...overrides,
    });
  }

  test('login, me, refresh rotation, and logout invalidation', async () => {
    const user = await seedUser({ role: 'student' });
    const dept = await Department.create({ name: 'CS', code: 'CS' });
    const cls = await Class.create({
      name: 'CS-3A',
      course: 'B.Tech CS',
      semester: 3,
      section: 'A',
      academicYear: '2026-27',
    });
    await Student.create({
      user: user._id,
      rollNo: 'CS24001',
      class: cls._id,
      department: dept._id,
      semester: 3,
      admissionYear: 2024,
    });

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'test@campusone.edu', password: 'Password@123' });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.success).toBe(true);
    expect(loginRes.body.data.accessToken).toBeTruthy();
    expect(loginRes.body.data.user.passwordHash).toBeUndefined();
    const cookies = loginRes.headers['set-cookie'];
    expect(cookies.some((c) => c.startsWith('refreshToken=') && c.includes('HttpOnly'))).toBe(true);

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${loginRes.body.data.accessToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.profile.rollNo).toBe('CS24001');

    const refreshRes = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookies);
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeTruthy();
    const rotatedCookies = refreshRes.headers['set-cookie'];

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${refreshRes.body.data.accessToken}`)
      .set('Cookie', rotatedCookies);
    expect(logoutRes.status).toBe(200);

    const afterLogout = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', rotatedCookies);
    expect(afterLogout.status).toBe(401);
  });

  test('locks account for 15 minutes after 5 failed login attempts', async () => {
    await seedUser();

    for (let i = 0; i < 4; i += 1) {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'test@campusone.edu', password: 'WrongPassword' });
      expect(res.status).toBe(401);
    }

    const fifth = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'test@campusone.edu', password: 'WrongPassword' });
    expect(fifth.status).toBe(423);
    expect(fifth.body.error.code).toBe('ACCOUNT_LOCKED');

    const validWhileLocked = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'test@campusone.edu', password: 'Password@123' });
    expect(validWhileLocked.status).toBe(423);
  });

  test('forgot/reset password and forced password change flow', async () => {
    await seedUser({ mustChangePassword: true });

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'test@campusone.edu', password: 'Password@123' });
    expect(loginRes.body.data.user.mustChangePassword).toBe(true);

    const changeRes = await request(app)
      .patch('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${loginRes.body.data.accessToken}`)
      .send({ currentPassword: 'Password@123', newPassword: 'NewPassword@456' });
    expect(changeRes.status).toBe(200);
    expect(changeRes.body.data.mustChangePassword).toBe(false);

    const forgotRes = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'test@campusone.edu' });
    expect(forgotRes.status).toBe(200);
    const resetToken = forgotRes.body.data.devResetToken;
    expect(resetToken).toBeTruthy();

    const resetRes = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: resetToken, newPassword: 'ResetPassword@789' });
    expect(resetRes.status).toBe(200);

    const loginAfterReset = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'test@campusone.edu', password: 'ResetPassword@789' });
    expect(loginAfterReset.status).toBe(200);
  });
});
