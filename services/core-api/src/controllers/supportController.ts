import { fail } from '../config';
import { ReservationService } from '../services/reservationService';
import { notify } from '../services/userFeatures';
import { Request, Response, NextFunction } from 'express';
import { db } from '../db/postgres';
import { AuthenticatedRequest } from '../middleware/auth';
import { InventoryService } from '../services/inventoryService';
import { PaymentAdapter } from '../services/paymentAdapter';

export class SupportController {
  static async searchAllBookings(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { query, status } = req.query;
      let bookings = Array.from(db.mem.reservations.values());

      if (status) {
        bookings = bookings.filter(b => b.status === status);
      }

      if (query) {
        const q = String(query).toLowerCase().trim();
        bookings = bookings.filter(b => 
          b.booking_reference.toLowerCase().includes(q) ||
          b.guest_details.fullName.toLowerCase().includes(q) ||
          b.guest_details.email.toLowerCase().includes(q)
        );
      }

      const enriched = bookings.map(b => {
        const prop = db.mem.properties.get(b.property_id);
        return {
          ...b,
          propertyTitle: prop?.title,
          propertyCity: prop?.city
        };
      });

      return res.json({
        success: true,
        data: enriched
      });
    } catch (err) {
      next(err);
    }
  }

  static async forceRefund(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { reservationId, refundAmount, reason } = req.body;
      const booking = db.mem.reservations.get(reservationId);
      if (!booking) {
        return res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'Reservation not found.' }
        });
      }

      const targetAmount = refundAmount === undefined ? booking.pricing.totalAmount : Number(refundAmount);
      if (!Number.isFinite(targetAmount) || targetAmount <= 0 || targetAmount > booking.pricing.totalAmount || targetAmount < booking.refund_amount) fail(400, 'Refund must be between the amount already refunded and the settled total.');
      if (!reason || typeof reason !== 'string' || reason.trim().length < 3 || reason.length > 1000) fail(400, 'A refund reason is required.');
      if (!['CANCELLED', 'REFUNDED'].includes(booking.status)) {
        await ReservationService.cancelReservation({ reservationId, userId: req.user!.id, role: req.user!.role, reason, overrideRefundAmount: targetAmount });
      }
      const amountToRefund = Math.max(0, +(targetAmount - booking.refund_amount).toFixed(2));
      let refundResult = { refundReference: booking.refund_reference };
      if (amountToRefund > 0) refundResult = await PaymentAdapter.processRefund({ transactionId: booking.payment_intent_id, amount: amountToRefund, reason });
      booking.refund_amount = Math.max(targetAmount, booking.refund_amount);
      booking.status = booking.refund_amount === booking.pricing.totalAmount ? 'REFUNDED' : 'CANCELLED';
      booking.payment_status = booking.refund_amount === booking.pricing.totalAmount ? 'REFUNDED' : 'PARTIALLY_REFUNDED';
      booking.refund_reference = refundResult.refundReference;
      booking.refund_status = 'PROCESSED';
      booking.updated_at = new Date().toISOString();
      if (amountToRefund > 0) notify(booking.user_id, 'Refund updated', `${booking.booking_reference}: total sandbox refund ${booking.refund_amount.toFixed(2)} USD.`, booking.id);
      const auditId = require('node:crypto').randomUUID();
      db.mem.audit_logs.set(auditId, { id: auditId, entity_type: 'RESERVATION', entity_id: booking.id, action: 'SUPPORT_REFUND', actor_id: req.user!.id, actor_role: req.user!.role, new_state: { amount: booking.refund_amount, reason }, timestamp: new Date().toISOString() });

      return res.json({
        success: true,
        data: {
          reservationId,
          refundAmount: booking.refund_amount,
          refundReference: refundResult.refundReference,
          status: 'REFUNDED'
        }
      });
    } catch (err) {
      next(err);
    }
  }
}

export class AdminController {
  static async getPlatformAnalytics(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const reservations = Array.from(db.mem.reservations.values());
      const confirmed = reservations.filter(r => r.status === 'CONFIRMED' || r.status === 'COMPLETED');
      
      const totalGmv = confirmed.reduce((acc, r) => acc + (r.pricing?.totalAmount || 0), 0);
      const totalBookings = reservations.length;
      const confirmedBookings = confirmed.length;
      const cancelledBookings = reservations.filter(r => r.status === 'CANCELLED' || r.status === 'REFUNDED').length;
      
      const propertiesCount = db.mem.properties.size;
      const roomTypesCount = db.mem.room_types.size;
      const usersCount = db.mem.users.size;

      // Occupancy calculation across all inventory
      const inventories = Array.from(db.mem.date_inventories.values());
      const totalInventory = inventories.reduce((acc, inv) => acc + inv.total_inventory, 0);
      const totalBooked = inventories.reduce((acc, inv) => acc + inv.booked_count, 0);
      const occupancyRate = totalInventory > 0 ? +((totalBooked / totalInventory) * 100).toFixed(1) : 0;

      return res.json({
        success: true,
        data: {
          metrics: {
            totalGmv: +totalGmv.toFixed(2),
            totalBookings,
            confirmedBookings,
            cancelledBookings,
            occupancyRate,
            activePropertiesCount: propertiesCount,
            totalRoomTypesCount: roomTypesCount,
            registeredUsersCount: usersCount,
            activeHoldsCount: Array.from(db.mem.inventory_holds.values()).filter(h => h.status === 'ACTIVE').length
          },
          statusCounts: Object.fromEntries(['CONFIRMED','CANCELLED','REFUNDED','COMPLETED','FAILED'].map(status => [status,reservations.filter(r => r.status === status).length])),
          recentAuditLogs: Array.from(db.mem.audit_logs.values()).slice(-10).reverse()
        }
      });
    } catch (err) {
      next(err);
    }
  }

  static async getAuditLogs(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const logs = Array.from(db.mem.audit_logs.values()).reverse();
      return res.json({
        success: true,
        data: logs
      });
    } catch (err) {
      next(err);
    }
  }
}
