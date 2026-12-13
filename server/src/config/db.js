const mongoose = require('mongoose');
const env = require('./env');
const logger = require('./logger');

let memoryServer = null;

async function connectDb() {
  if (mongoose.connection.readyState === 1) return mongoose.connection;

  if (env.useInMemoryDb) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    const uri = memoryServer.getUri();
    await mongoose.connect(uri);
    logger.info({ uri }, 'Connected to in-memory MongoDB');
    return mongoose.connection;
  }

  await mongoose.connect(env.mongoUri);
  logger.info({ mongoUri: env.mongoUri }, 'Connected to MongoDB');
  return mongoose.connection;
}

async function disconnectDb() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

async function connectTestDb() {
  if (mongoose.connection.readyState === 1) return;
  const { MongoMemoryServer } = require('mongodb-memory-server');
  memoryServer = await MongoMemoryServer.create();
  await mongoose.connect(memoryServer.getUri());
}

async function clearTestDb() {
  const { collections } = mongoose.connection;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
}

async function disconnectTestDb() {
  await disconnectDb();
}

module.exports = {
  connectDb,
  disconnectDb,
  connectTestDb,
  clearTestDb,
  disconnectTestDb,
};
