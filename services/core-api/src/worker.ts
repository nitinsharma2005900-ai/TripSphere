import { db } from './db/postgres';
import { redis, runMaintenance } from './services/jobService';
async function main() {
  await db.init();
  if (!redis) throw new Error('REDIS_URL is required for a standalone worker.');
  let stopping = false;
  let signalStop!: () => void;
  const stopped = new Promise<void>(resolve => { signalStop = resolve; });
  const shutdown = async () => { stopping = true; signalStop(); };
  process.on('SIGTERM', shutdown); process.on('SIGINT', shutdown);
  while (!stopping) {
    try { await runMaintenance(); }
    catch (err: any) { console.error('[worker]', err.message); }
    await Promise.race([stopped, new Promise(resolve => { const timer = setTimeout(resolve, 30000); timer.unref(); })]);
  }
  await redis.quit(); await db.close();
}
main().catch(err => { console.error('[worker-startup]', err.message); process.exitCode = 1; });
