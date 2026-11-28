import { db } from './db/postgres';
import { redis, runMaintenance } from './services/jobService';
async function main() {
  await db.init();
  if (!redis) throw new Error('REDIS_URL is required for a standalone worker.');
  let stopping = false;
  const shutdown = async () => { stopping = true; };
  process.on('SIGTERM', shutdown); process.on('SIGINT', shutdown);
  while (!stopping) {
    try { await runMaintenance(); }
    catch (err: any) { console.error('[worker]', err.message); }
    await new Promise(resolve => setTimeout(resolve, 30000));
  }
  await redis.quit(); await db.close();
}
main().catch(err => { console.error('[worker-startup]', err.message); process.exitCode = 1; });
