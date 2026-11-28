import { Router } from 'express';
import { SupportController, AdminController } from '../controllers/supportController';
import { authenticate, requireRole } from '../middleware/auth';
import { fail } from '../config';
import { db } from '../db/postgres';

export const supportRouter = Router();
supportRouter.use(authenticate, requireRole('BOOKING_SUPPORT_AGENT', 'PLATFORM_ADMINISTRATOR'));
supportRouter.get('/reservations', SupportController.searchAllBookings);
supportRouter.post('/force-refund', SupportController.forceRefund);

// Extend / Recover Hold
supportRouter.post('/extend-hold', async (req, res, next) => {
  try {
    const { holdId, extensionMinutes = 15 } = req.body;
    const hold = db.mem.inventory_holds.get(holdId);
    if (!hold) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Hold record not found.' }
      });
    }

    if (hold.status !== 'ACTIVE' || Date.parse(hold.expires_at) <= Date.now()) fail(409, 'Only active holds can be extended. Create a fresh hold after expiry.');
    if (!Number.isInteger(extensionMinutes) || extensionMinutes < 1 || extensionMinutes > 30) fail(400, 'Extension must be between 1 and 30 minutes.');
    const currentExpiry = new Date(hold.expires_at).getTime();
    const newExpiry = new Date(Math.max(Date.now(), currentExpiry) + extensionMinutes * 60 * 1000).toISOString();
    
    hold.expires_at = newExpiry;
    hold.status = 'ACTIVE';

    return res.json({
      success: true,
      data: {
        holdId,
        newExpiresAt: newExpiry,
        status: 'ACTIVE'
      }
    });
  } catch (err) {
    next(err);
  }
});

export const adminRouter = Router();
adminRouter.use(authenticate, requireRole('PLATFORM_ADMINISTRATOR'));
adminRouter.get('/analytics', AdminController.getPlatformAnalytics);
adminRouter.get('/audit-logs', AdminController.getAuditLogs);
