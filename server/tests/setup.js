process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test_access_secret';
process.env.JWT_REFRESH_SECRET = 'test_refresh_secret';
process.env.RAZORPAY_WEBHOOK_SECRET = 'test_webhook_secret';
process.env.PAYMENT_GATEWAY = 'simulator';
process.env.BCRYPT_ROUNDS = '4'; // fast in test; defaults to 12 in non-test

const { connectTestDb, clearTestDb, disconnectTestDb } = require('../src/config/db');

beforeAll(async () => {
  await connectTestDb();
});

afterEach(async () => {
  await clearTestDb();
});

afterAll(async () => {
  await disconnectTestDb();
});
