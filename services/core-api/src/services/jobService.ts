import Redis from 'ioredis';
import { randomUUID } from 'node:crypto';
import { InventoryService } from './inventoryService';
export const redis = process.env.REDIS_URL ? new Redis(process.env.REDIS_URL, { lazyConnect: true, maxRetriesPerRequest: 1, connectTimeout: 5000 }) : null;
redis?.on('error', () => {});
export async function runMaintenance() {
  const owner = randomUUID();
  const acquired = redis ? await redis.set('tripsphere:maintenance:lease', owner, 'PX', 60000, 'NX') : 'OK';
  if (!acquired) return;
  try {
    const released = await InventoryService.cleanExpiredHolds();
    await redis?.set('tripsphere:maintenance:heartbeat', JSON.stringify({ timestamp: new Date().toISOString(), released, status: 'OK' }), 'EX', 120);
    return released;
  } catch (error: any) {
    await redis?.xadd('tripsphere:maintenance:failures', 'MAXLEN', '~', 1000, '*', 'timestamp', new Date().toISOString(), 'error', 'Maintenance failed; automatic retry scheduled');
    throw error;
  } finally {
    await redis?.eval("if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end", 1, 'tripsphere:maintenance:lease', owner);
  }
}
