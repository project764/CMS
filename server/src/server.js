const env = require('./config/env');
const logger = require('./config/logger');
const { connectDb, disconnectDb } = require('./config/db');
const { createApp } = require('./app');

async function start() {
  await connectDb();
  if (env.autoSeedDemo) {
    const { seedDemoData } = require('./seed/demoData');
    await seedDemoData();
    logger.info('Demo data seeded for local mode');
  }

  const app = createApp();
  const server = app.listen(env.port, () => {
    logger.info({ port: env.port }, 'CampusOne CMS server listening');
  });

  const shutdown = async () => {
    server.close(async () => {
      await disconnectDb();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

if (require.main === module) {
  start().catch((err) => {
    logger.error({ err }, 'Failed to start server');
    process.exit(1);
  });
}

module.exports = { start };
