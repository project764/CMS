const pino = require('pino');
const env = require('./env');

const logger = pino({
  level: env.nodeEnv === 'test' ? 'silent' : process.env.LOG_LEVEL || 'info',
});

module.exports = logger;
