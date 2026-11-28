import { confirmInput } from '../validation';
import { Request, Response, NextFunction } from 'express';
import { ReservationService } from '../services/reservationService';
import { AuthenticatedRequest } from '../middleware/auth';
import { db } from '../db/postgres';

export class ReservationController {
  static async confirmReservation(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { holdId, idempotencyKey, guestDetails, paymentDetails } = confirmInput.parse(req.body);

      if (!holdId || !guestDetails || !guestDetails.fullName || !guestDetails.email) {
        return res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'holdId and guestDetails (fullName, email) are required.' }
        });
      }

      const userId = req.user ? req.user.id : (req.body.userId || '11111111-1111-4111-8111-111111111111');
      const key = idempotencyKey || `pay_${holdId}`;

      const reservation = await ReservationService.confirmReservation({
        holdId,
        userId,
        idempotencyKey: key,
        guestDetails,
        paymentDetails
      });

      return res.status(201).json({
        success: true,
        data: reservation
      });
    } catch (err: any) {
      if (err.message && (err.message.includes('expired') || err.message.includes('no longer active'))) {
        return res.status(410).json({
          success: false,
          error: { code: 'HOLD_EXPIRED', message: err.message }
        });
      }
      if (err.message && err.message.includes('Payment failed')) {
        return res.status(402).json({
          success: false,
          error: { code: 'PAYMENT_FAILED', message: err.message }
        });
      }
      next(err);
    }
  }

  static async listReservations(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const role = req.user?.role || 'TRAVELER';
      const userId = req.user?.id;
      let allBookings = Array.from(db.mem.reservations.values());

      if (role === 'TRAVELER') {
        allBookings = allBookings.filter(b => b.user_id === userId);
      } else if (role === 'PROPERTY_MANAGER') {
        const managedProps = Array.from(db.mem.properties.values())
          .filter(p => p.manager_id === userId)
          .map(p => p.id);
        allBookings = allBookings.filter(b => managedProps.includes(b.property_id));
      }

      // Enrich with property and room names
      const enriched = allBookings.map(b => {
        const property = db.mem.properties.get(b.property_id);
        const room = db.mem.room_types.get(b.room_type_id);
        return {
          ...b,
          propertyTitle: property?.title,
          propertyCity: property?.city,
          propertyCountry: property?.country,
          propertyHeroImage: property?.hero_image,
          roomName: room?.name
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

  static async getReservationById(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const booking = db.mem.reservations.get(id) ||
        Array.from(db.mem.reservations.values()).find(r => r.booking_reference === id);

      if (!booking) {
        return res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'Reservation not found.' }
        });
      }

      const property = db.mem.properties.get(booking.property_id);
      const room = db.mem.room_types.get(booking.room_type_id);

      return res.json({
        success: true,
        data: {
          ...booking,
          property,
          room
        }
      });
    } catch (err) {
      next(err);
    }
  }

  static async cancelReservation(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { reason } = req.body;
      const userId = req.user?.id || 'traveler-user';
      const role = req.user?.role || 'TRAVELER';

      const result = await ReservationService.cancelReservation({
        reservationId: id,
        userId,
        role,
        reason
      });

      return res.json({
        success: true,
        data: result
      });
    } catch (err: any) {
      if (err.message && err.message.includes('already')) {
        return res.status(400).json({
          success: false,
          error: { code: 'ALREADY_CANCELLED', message: err.message }
        });
      }
      next(err);
    }
  }

  static async getVoucher(req: Request, res: Response, next: NextFunction) {
    try {
      const { reference } = req.params;
      const voucherData = ReservationService.getVoucherData(reference);

      if (!voucherData) {
        return res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'Voucher not found for reference.' }
        });
      }

      return res.json({
        success: true,
        data: voucherData
      });
    } catch (err) {
      next(err);
    }
  }
}
