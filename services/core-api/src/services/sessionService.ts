import { createHash, randomBytes, randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { db } from '../db/postgres';
import { JWT_SECRET, fail } from '../config';
export const digest = (token: string) => createHash('sha256').update(token).digest('hex');
export function createSession(user: any) {
  const id = randomUUID();
  const refreshToken = randomBytes(48).toString('hex');
  db.mem.sessions.set(id, { id, user_id: user.id, refresh_hash: digest(refreshToken),
    expires_at: new Date(Date.now() + 7 * 86400000).toISOString(), revoked: false, created_at: new Date().toISOString() });
  return { token: jwt.sign({ id: user.id, email: user.email, role: user.role, fullName: user.full_name, sid: id }, JWT_SECRET,
    { expiresIn: '30m', algorithm: 'HS256', issuer: 'tripsphere', audience: 'tripsphere-web' }), refreshToken };
}
export function rotateSession(refreshToken: string) {
  const session = Array.from(db.mem.sessions.values()).find(s => s.refresh_hash === digest(refreshToken));
  if (!session || session.revoked || Date.parse(session.expires_at) <= Date.now()) fail(401, 'Session expired. Sign in again.', 'INVALID_SESSION');
  session.revoked = true;
  return createSession(db.mem.users.get(session.user_id));
}
