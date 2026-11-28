import { holdInput, stayDates } from '../validation';
import { fail } from '../config';
import { Request, Response, NextFunction } from 'express';
import { InventoryService } from '../services/inventoryService';
import { PricingServiceAdapter } from '../services/pricingServiceAdapter';
import { AuthenticatedRequest } from '../middleware/auth';
import { db } from '../db/postgres';

export class InventoryController {
  static async createHold(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const {
        roomTypeId,
        checkInDate,
        checkOutDate,
        roomsCount = 1,
        guestsCount = 2,
        ratePlanId,
        idempotencyKey,
        promoCode
      } = holdInput.parse(req.body);
      const nights = stayDates(checkInDate, checkOutDate);

      if (!roomTypeId || !checkInDate || !checkOutDate) {
        return res.status(400).json({
          success: false,
          error: { code: 'MISSING_FIELDS', message: 'roomTypeId, checkInDate, and checkOutDate are required.' }
        });
      }

      const roomType = db.mem.room_types.get(roomTypeId);
      if (!roomType) {
        return res.status(404).json({
          success: false,
          error: { code: 'ROOM_NOT_FOUND', message: 'Room type not found.' }
        });
      }

      if (guestsCount > roomType.max_guests * roomsCount) fail(400, 'Guest count exceeds room capacity.');
      // Check rate plan discount
      let discountPct = 0;
      if (ratePlanId) {
        const rp = db.mem.rate_plans.get(ratePlanId);
        if (!rp || rp.room_type_id !== roomTypeId || nights < rp.min_nights) fail(400, 'Rate plan is invalid for this room or length of stay.');
        discountPct = rp.discount_percent;
      }

      // Calculate price quote via pricing service
      const pricing = await PricingServiceAdapter.calculatePrice({
        roomTypeId,
        basePricePerNight: roomType.base_price_per_night,
        checkInDate,
        checkOutDate,
        roomsCount,
        guestsCount,
        ratePlanDiscountPercent: discountPct,
        promoCode
      });

      const userId = req.user ? req.user.id : (req.body.userId || 'guest-traveler');
      const key = idempotencyKey || `hold_idem_${roomTypeId}_${checkInDate}_${checkOutDate}_${Date.now()}`;

      const hold = await InventoryService.createHold({
        roomTypeId,
        userId,
        idempotencyKey: key,
        checkInDate,
        checkOutDate,
        roomsCount,
        quotedPricePerNight: pricing.baseRatePerNight,
        quotedTaxAmount: pricing.taxAmount,
        quotedTotalAmount: pricing.totalAmount,
        ratePlanId, pricing, guestsCount, promoCode
      });

      return res.status(201).json({
        success: true,
        data: {
          holdId: hold.id,
          expiresAt: hold.expires_at,
          remainingSeconds: Math.max(0, Math.round((new Date(hold.expires_at).getTime() - Date.now()) / 1000)),
          pricing: hold.pricing || pricing,
          status: hold.status
        }
      });
    } catch (err: any) {
      if (err.message && err.message.includes('Insufficient inventory')) {
        return res.status(409).json({
          success: false,
          error: { code: 'INSUFFICIENT_INVENTORY', message: err.message }
        });
      }
      next(err);
    }
  }

  static async releaseHold(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { holdId } = req.body;
      if (!holdId) {
        return res.status(400).json({
          success: false,
          error: { code: 'MISSING_HOLD_ID', message: 'holdId is required.' }
        });
      }

      const hold = db.mem.inventory_holds.get(holdId);
      if (!hold) fail(404, 'Hold not found.');
      if (hold.user_id !== req.user?.id) fail(403, 'This hold belongs to another traveler.', 'FORBIDDEN');
      const released = await InventoryService.releaseHold(holdId, 'RELEASED');
      return res.json({
        success: true,
        data: {
          holdId,
          status: released?.status || 'RELEASED'
        }
      });
    } catch (err) {
      next(err);
    }
  }

  static async sweepExpired(req: Request, res: Response, next: NextFunction) {
    try {
      const count = await InventoryService.cleanExpiredHolds();
      return res.json({
        success: true,
        data: { releasedCount: count }
      });
    } catch (err) {
      next(err);
    }
  }
}
