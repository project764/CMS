const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 5000),
  mongoUri: process.env.MONGO_URI || 'mongodb://localhost:27017/college_cms',
  useInMemoryDb: process.env.USE_IN_MEMORY_DB === 'true',
  autoSeedDemo: process.env.AUTO_SEED_DEMO === 'true',
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || 'dev_access_secret_change_me',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'dev_refresh_secret_change_me',
  jwtAccessExpires: process.env.JWT_ACCESS_EXPIRES || '15m',
  jwtRefreshExpires: process.env.JWT_REFRESH_EXPIRES || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  bcryptRounds: Number(process.env.BCRYPT_ROUNDS || (process.env.NODE_ENV === 'test' ? 4 : 12)),
  attendanceThreshold: Number(process.env.ATTENDANCE_THRESHOLD || 75),
  paymentGateway: process.env.PAYMENT_GATEWAY || 'simulator',
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || 'dev_webhook_secret_123',
  paymentCurrency: process.env.PAYMENT_CURRENCY || 'INR',
  receiptPrefix: process.env.RECEIPT_PREFIX || 'RCPT',
  invoicePrefix: process.env.INVOICE_PREFIX || 'INV',
  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: Number(process.env.SMTP_PORT || 587),
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  smtpFrom: process.env.SMTP_FROM || 'noreply@campusone.edu',
  libraryDefaults: {
    loanDays: Number(process.env.LIBRARY_LOAN_DAYS || 14),
    maxBooksPerStudent: Number(process.env.LIBRARY_MAX_BOOKS || 3),
    maxRenewals: Number(process.env.LIBRARY_MAX_RENEWALS || 1),
    finePerDay: Number(process.env.LIBRARY_FINE_PER_DAY || 2),
    fineCap: Number(process.env.LIBRARY_FINE_CAP || 200),
    reservationHoldHours: Number(process.env.LIBRARY_RESERVATION_HOLD_HOURS || 48),
    blockIssueIfFinesAbove: Number(process.env.LIBRARY_BLOCK_FINES_ABOVE || 100),
  },
};

module.exports = env;
