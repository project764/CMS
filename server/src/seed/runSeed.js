const { connectDb, disconnectDb } = require('../config/db');
const { seedDemoData } = require('./demoData');
const logger = require('../config/logger');

async function main() {
  await connectDb();
  const reset = process.argv.includes('--reset');
  const res = await seedDemoData({ reset });
  logger.info({ res }, 'Seed completed');
  await disconnectDb();
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
