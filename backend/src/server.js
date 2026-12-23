const http = require('http');
const env = require('./config/env');
const { connectDB, disconnectDB, isUsingInMemoryDb } = require('./config/db');
const app = require('./app');
const { initSocket } = require('./services/socketService');
const { startReminderScheduler, stopReminderScheduler } = require('./services/reminderService');
const { seedDatabase } = require('./scripts/seed');
const User = require('./models/User');

async function start() {
  await connectDB();

  if (isUsingInMemoryDb()) {
    const count = await User.countDocuments();
    if (count === 0) {
      await seedDatabase({ silent: false });
    }
  }

  const server = http.createServer(app);
  initSocket(server, env.clientUrl);
  startReminderScheduler();

  server.listen(env.port, () => {
    console.log(`[Server] CarePulse API running on http://localhost:${env.port}`);
  });

  const shutdown = async () => {
    console.log('\n[Server] Shutting down gracefully...');
    await stopReminderScheduler();
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('[Server] Failed to start:', err);
  process.exit(1);
});

