const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const mongoSanitize = require('express-mongo-sanitize');
const rateLimit = require('express-rate-limit');
const env = require('./config/env');
const requestId = require('./middleware/requestId');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const { ok } = require('./utils/apiResponse');
const authRoutes = require('./routes/authRoutes');
const adminRoutes = require('./routes/adminRoutes');
const timetableRoutes = require('./routes/timetableRoutes');
const attendanceRoutes = require('./routes/attendanceRoutes');
const announcementRoutes = require('./routes/announcementRoutes');
const { assignmentRouter, submissionRouter } = require('./routes/assignmentRoutes');
const { gradeRouter, reportCardRouter } = require('./routes/gradeRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const { messageRouter, notificationRouter } = require('./routes/communicationRoutes');
const parentRoutes = require('./routes/parentRoutes');
const feeRoutes = require('./routes/feeRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const reportRoutes = require('./routes/reportRoutes');
const libraryRoutes = require('./routes/libraryRoutes');

function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(requestId);
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: [env.clientUrl, 'http://localhost:5173', 'http://127.0.0.1:5173'],
      credentials: true,
    })
  );

  // Raw body capture for payment webhook signature verification
  app.use(
    express.json({
      limit: '2mb',
      verify: (req, res, buf) => {
        if (req.originalUrl && req.originalUrl.includes('/payments/webhook')) {
          req.rawBody = buf.toString('utf8');
        }
      },
    })
  );
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());
  app.use(mongoSanitize());

  if (env.nodeEnv !== 'test') {
    app.use(
      '/api/v1/auth/login',
      rateLimit({
        windowMs: 15 * 60 * 1000,
        max: 50,
        standardHeaders: true,
        legacyHeaders: false,
      })
    );
  }

  app.use('/uploads', express.static(path.resolve(__dirname, '../uploads')));

  app.get('/health', (req, res) => {
    return ok(res, { status: 'ok', timestamp: new Date().toISOString() }, 'Healthy');
  });

  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/admin', adminRoutes);
  app.use('/api/v1/timetable', timetableRoutes);
  app.use('/api/v1/attendance', attendanceRoutes);
  app.use('/api/v1/announcements', announcementRoutes);
  app.use('/api/v1/assignments', assignmentRouter);
  app.use('/api/v1/submissions', submissionRouter);
  app.use('/api/v1/grades', gradeRouter);
  app.use('/api/v1/report-card', reportCardRouter);
  app.use('/api/v1/dashboard', dashboardRoutes);
  app.use('/api/v1/messages', messageRouter);
  app.use('/api/v1/notifications', notificationRouter);
  app.use('/api/v1/parent', parentRoutes);
  app.use('/api/v1/fees', feeRoutes);
  app.use('/api/v1/payments', paymentRoutes);
  app.use('/api/v1/reports', reportRoutes);
  app.use('/api/v1/library', libraryRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
