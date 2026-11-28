import { Router } from 'express';
import { AuthController } from '../controllers/authController';
import { authenticate } from '../middleware/auth';

import { rotateSession } from '../services/sessionService';
import { db } from '../db/postgres';
import { AuthenticatedRequest } from '../middleware/auth';
const router = Router();
router.post('/refresh', (req, res, next) => {
  try {
    const refreshToken = req.headers.cookie?.split(';').map(s => s.trim()).find(s => s.startsWith('tripsphere_refresh='))?.split('=')[1];
    if (!refreshToken) return res.status(401).json({ success: false, error: { message: 'Sign in again.' } });
    const session = rotateSession(refreshToken);
    res.cookie('tripsphere_refresh', session.refreshToken, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/api/v1/auth', maxAge: 7 * 86400000 });
    return res.json({ success: true, data: { token: session.token } });
  } catch (err) { next(err); }
});
router.post('/logout', authenticate, (req: AuthenticatedRequest, res) => {
  const session = db.mem.sessions.get(req.user!.sessionId!); if (session) session.revoked = true;
  res.clearCookie('tripsphere_refresh', { path: '/api/v1/auth' }); res.json({ success: true });
});
router.post('/register', AuthController.register);
router.post('/login', AuthController.login);
router.get('/me', authenticate, AuthController.getMe);

export default router;
