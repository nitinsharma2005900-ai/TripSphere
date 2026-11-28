import { randomUUID } from 'node:crypto';
import { db } from '../db/postgres';
export function notify(userId: string, title: string, message: string, reservationId?: string) {
  const id = randomUUID();
  db.mem.notifications.set(id, { id, user_id: userId, title, message, reservation_id: reservationId || null,
    read: false, delivery_status: 'IN_APP', created_at: new Date().toISOString() });
}
