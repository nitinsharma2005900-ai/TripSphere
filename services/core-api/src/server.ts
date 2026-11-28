import { redis, runMaintenance } from './services/jobService';
import { app } from './app';
import { db } from './db/postgres';
import { seedDatabase } from './db/seed';

const PORT = process.env.PORT || 4000;

async function bootstrap() {
  await db.init();
  await db.transaction(async () => seedDatabase());

  const server = app.listen(PORT, () => {
    console.log(`[TripSphere Core API] Running on http://localhost:${PORT}`);
    console.log(`[TripSphere Core API] Health check: http://localhost:${PORT}/health`);
  });

  // Background sweep every 60 seconds for expired holds
  const interval = setInterval(async () => {
    try {
      const count = await runMaintenance();
      if ((count || 0) > 0) {
        console.log(`[Inventory Worker] Released ${count} expired inventory holds.`);
      }
    } catch (e: any) {
      console.warn('[Inventory Worker Error]:', e.message);
    }
  }, 60000);

  // Graceful shutdown
  const shutdown = () => {
    console.log('[TripSphere Core API] Gracefully shutting down...');
    clearInterval(interval);
    server.close(async () => {
      await redis?.quit();
      await db.close();
      console.log('[TripSphere Core API] Closed.');
      process.exit(0);
    });
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

if (require.main === module) {
  bootstrap().catch(err => { console.error('[startup]', err.message); process.exitCode = 1; });
}
