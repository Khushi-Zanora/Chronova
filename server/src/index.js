import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env, validateEnv } from './config/env.js';
import { runReminderScan } from './services/notificationService.js';

async function startServer() {
  try {
    validateEnv();
    await connectDB();
    console.log(`[CHRONOVA] Connected to MongoDB (${env.nodeEnv})`);

    const app = createApp();
    const server = app.listen(env.port, () => {
      console.log(`[CHRONOVA] API server listening on http://localhost:${env.port}`);
    });

    // Reliable backend reminder scheduler (runs every 60 seconds)
    const reminderInterval = setInterval(() => {
      runReminderScan().catch((err) => {
        console.error('[CHRONOVA] Reminder scan error:', err.message);
      });
    }, 60 * 1000);

    const shutdown = async (signal) => {
      console.log(`\n[CHRONOVA] ${signal} received. Shutting down gracefully...`);
      clearInterval(reminderInterval);
      server.close(async () => {
        await disconnectDB();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    console.error('[CHRONOVA] Failed to start server:', err.message);
    process.exit(1);
  }
}

startServer();
