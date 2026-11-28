import 'dotenv/config';
import { randomBytes } from 'node:crypto';
const configured = process.env.JWT_SECRET;
if (process.env.NODE_ENV === 'production' && (!configured || configured.length < 32 || /change|example|tripsphere_jwt/i.test(configured))) {
  throw new Error('A unique JWT_SECRET with at least 32 characters is required.');
}
export const JWT_SECRET = configured || randomBytes(48).toString('hex');
export function fail(status: number, message: string, code = 'VALIDATION_ERROR'): never {
  throw Object.assign(new Error(message), { status, code });
}
