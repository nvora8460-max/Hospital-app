const mongoose = require('mongoose');
const env = require('./env');

let memoryServer = null;

async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  let uri = env.mongodbUri;

  if (!uri || env.useInMemoryDb) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri();
    if (env.nodeEnv !== 'test') {
      console.log(`[DB] Started in-memory MongoDB at ${uri}`);
    }
  }

  await mongoose.connect(uri);

  if (env.nodeEnv !== 'test') {
    console.log(`[DB] Connected to MongoDB (${mongoose.connection.name})`);
  }

  return mongoose.connection;
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

async function isReplicaSet() {
  try {
    const admin = mongoose.connection.db.admin();
    const hello = await admin.command({ hello: 1 });
    return Boolean(hello.setName);
  } catch {
    return false;
  }
}

async function withOptionalTransaction(fn) {
  const replicaSet = await isReplicaSet();
  if (!replicaSet) {
    return fn(null);
  }

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

module.exports = {
  connectDB,
  disconnectDB,
  withOptionalTransaction,
  isUsingInMemoryDb: () => Boolean(memoryServer),
};

