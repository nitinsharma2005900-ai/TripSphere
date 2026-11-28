import { checkInInstant } from './timezone';
import { fail } from '../config';
import { notify } from './userFeatures';
import { randomUUID as uuidv4 } from 'node:crypto';
import { db } from '../db/postgres';
import { InventoryService } from './inventoryService';
import { PaymentAdapter } from './paymentAdapter';

export class ReservationService {
  /**
   * Assessment 07: Atomic Reservation Confirmation.
   * Converts held inventory into permanently booked inventory within a transaction.
   * Rejects expired holds and prevents double bookings.
   */
  static async confirmReservation(params: {
    holdId: string;
    userId: string;
    idempotencyKey: string;
    guestDetails: {
      fullName: string;
      email: string;
      phone: string;
      specialRequests?: string;
    };
    paymentDetails?: {
      cardNumber?: string;
      cardExpMonth?: string;
      cardExpYear?: string;
      cardCvc?: string;
    };
  }) {
    // 1. Fetch hold record
    const hold = db.mem.inventory_holds.get(params.holdId);
    if (!hold) {
      throw new Error('Inventory hold not found');
    }

    if (hold.user_id !== params.userId) fail(403, 'This hold belongs to another traveler.', 'FORBIDDEN');
    const previous = Array.from(db.mem.reservations.values()).find(b => b.hold_id === hold.id);
    if (previous) return previous;
    const reusedPayment = db.mem.payment_records.get(params.idempotencyKey);
    if (reusedPayment?.reservation_id) fail(409, 'Payment key is already attached to another reservation.');
    if (hold.status !== 'ACTIVE') {
      throw new Error(`Inventory hold is no longer active (status: ${hold.status})`);
    }

    if (new Date(hold.expires_at) < new Date()) {
      await InventoryService.releaseHold(hold.id, 'EXPIRED');
      throw new Error('Inventory hold has expired. Please select your room dates again.');
    }

    const totalQuoted = Number(hold.pricing?.totalAmount ?? hold.quoted_total_amount);
    if (!Number.isFinite(totalQuoted) || totalQuoted <= 0 || !Number.isFinite(Number(hold.quoted_total_amount)) || Number(hold.quoted_total_amount) <= 0) {
      fail(400, 'Hold pricing is invalid or unavailable. Please start a new reservation.', 'INVALID_PRICING');
    }

    // 2. Process sandbox payment
    const paymentResult = await PaymentAdapter.processPayment({
      amount: hold.quoted_total_amount,
      currency: hold.currency,
      idempotencyKey: params.idempotencyKey,
      ...params.paymentDetails
    });

    if (!paymentResult.success) {
      throw new Error(`Payment failed: ${paymentResult.errorMessage || 'Transaction could not be authorized'}`);
    }

    // 3. Atomic database commit of reservation
    return await db.transaction(async () => {
      const roomType = db.mem.room_types.get(hold.room_type_id);
      if (!roomType) {
        throw new Error('Room type not found');
      }

      // Convert held inventory into booked inventory for each night
      const current = new Date(hold.check_in_date);
      const end = new Date(hold.check_out_date);

      while (current < end) {
        const d = current.toISOString().split('T')[0];
        const key = `${hold.room_type_id}_${d}`;
        const inv = db.mem.date_inventories.get(key);
        if (!inv) {
          throw new Error(`Inventory record missing for date ${d}`);
        }

        // Safety check
        if (inv.held_count < hold.rooms_count) {
          throw new Error(`Hold discrepancy detected on date ${d}`);
        }

        inv.held_count -= hold.rooms_count;
        inv.booked_count += hold.rooms_count;
        inv.updated_at = new Date().toISOString();

        current.setUTCDate(current.getUTCDate() + 1);
      }

      // Mark hold as CONFIRMED
      hold.status = 'CONFIRMED';

      // Generate human-friendly booking reference (e.g. TS-2026-X89K2A)
      const bookingRef = `TS-${new Date().getUTCFullYear()}-${uuidv4().replace(/-/g, '').slice(0, 6).toUpperCase()}`;

      const reservation = {
        id: uuidv4(),
        booking_reference: bookingRef,
        user_id: params.userId,
        property_id: roomType.property_id,
        room_type_id: roomType.id,
        rate_plan_id: hold.rate_plan_id,
        hold_id: hold.id,
        check_in_date: hold.check_in_date,
        check_out_date: hold.check_out_date,
        rooms_count: hold.rooms_count,
        guests_count: hold.guests_count || 2,
        guest_details: params.guestDetails,
        pricing: hold.pricing || {
          nightsCount: Math.round((new Date(hold.check_out_date).getTime() - new Date(hold.check_in_date).getTime()) / (1000 * 3600 * 24)),
          roomsCount: hold.rooms_count,
          baseRatePerNight: hold.quoted_price_per_night,
          roomSubtotal: hold.quoted_price_per_night * hold.rooms_count * Math.round((new Date(hold.check_out_date).getTime() - new Date(hold.check_in_date).getTime()) / (1000 * 3600 * 24)),
          seasonalMultiplier: 1.15,
          discountRate: 0,
          discountAmount: 0,
          serviceFee: 50,
          taxRate: 12.0,
          taxAmount: hold.quoted_tax_amount,
          cleaningFee: 0,
          totalAmount: hold.quoted_total_amount,
          currency: hold.currency
        },
        status: 'CONFIRMED' as const,
        payment_status: 'SUCCEEDED' as const,
        payment_intent_id: paymentResult.transactionId,
        payment_provider: 'sandbox',
        cancellation_reason: null,
        cancellation_date: null,
        refund_amount: 0,
        refund_status: 'NONE' as const,
        refund_reference: null,
        voucher_url: `/api/v1/reservations/voucher/${bookingRef}`,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      db.mem.reservations.set(reservation.id, reservation);
      const payment = db.mem.payment_records.get(params.idempotencyKey);
      if (payment) payment.reservation_id = reservation.id;
      notify(params.userId, 'Booking confirmed', `${bookingRef} is confirmed. Your sandbox voucher is ready.`, reservation.id);

      // Audit log
      db.mem.audit_logs.set(uuidv4(), {
        id: uuidv4(),
        entity_type: 'RESERVATION',
        entity_id: reservation.id,
        action: 'CONFIRM_RESERVATION',
        actor_id: params.userId,
        actor_role: 'TRAVELER',
        previous_state: { hold_status: 'ACTIVE' },
        new_state: { booking_reference: bookingRef, status: 'CONFIRMED' },
        timestamp: new Date().toISOString()
      });

      return reservation;
    });
  }

  /**
   * Assessment 07 & 12: Cancellation and refund processing with inventory restoration.
   */
  static async cancelReservation(params: {
    reservationId: string;
    userId: string;
    role: string;
    reason?: string;
    overrideRefundAmount?: number;
  }) {
    const booking = db.mem.reservations.get(params.reservationId) || 
      Array.from(db.mem.reservations.values()).find(r => r.booking_reference === params.reservationId);

    if (!booking) {
      throw new Error('Reservation not found');
    }

    if (!['BOOKING_SUPPORT_AGENT', 'PLATFORM_ADMINISTRATOR'].includes(params.role) && booking.user_id !== params.userId) fail(403, 'Only the traveler or support may cancel this booking.', 'FORBIDDEN');
    if (booking.status === 'CANCELLED' || booking.status === 'REFUNDED') return { booking, refundAmount: booking.refund_amount, cancellationFee: +(booking.pricing.totalAmount - booking.refund_amount).toFixed(2), refundReference: booking.refund_reference, isFreeCancellation: booking.refund_amount === booking.pricing.totalAmount };
    if (booking.check_in_date < new Date().toISOString().slice(0,10)) fail(409, 'Past stays cannot be cancelled.');

    const property = db.mem.properties.get(booking.property_id);
    const cancelWindowHours = property?.cancellation_policy_hours || 48;
    const penaltyPercent = property?.cancellation_fee_percent || 15.0;

    // Check cancellation deadline
    const checkInDateTime = checkInInstant(booking.check_in_date, property?.check_in_time || '15:00', property?.timezone || ({Japan:'Asia/Tokyo',Greece:'Europe/Athens',Italy:'Europe/Rome',Indonesia:'Asia/Makassar',Switzerland:'Europe/Zurich'} as Record<string,string>)[property?.country] || 'UTC');
    const hoursRemaining = (checkInDateTime.getTime() - Date.now()) / (1000 * 3600);

    let refundAmount = 0;
    let feeAmount = 0;

    if (hoursRemaining >= cancelWindowHours) {
      // Free cancellation
      refundAmount = booking.pricing.totalAmount;
      feeAmount = 0;
    } else {
      // Late cancellation penalty
      feeAmount = +(booking.pricing.totalAmount * (penaltyPercent / 100)).toFixed(2);
      refundAmount = +(booking.pricing.totalAmount - feeAmount).toFixed(2);
    }

    const plan = db.mem.rate_plans.get(booking.rate_plan_id);
    if (plan?.type === 'NON_REFUNDABLE') { feeAmount = booking.pricing.totalAmount; refundAmount = 0; }
    if (params.overrideRefundAmount !== undefined) {
      if (!['BOOKING_SUPPORT_AGENT','PLATFORM_ADMINISTRATOR'].includes(params.role)) fail(403, 'Refund override requires support authorization.');
      if (!Number.isFinite(params.overrideRefundAmount) || params.overrideRefundAmount < 0 || params.overrideRefundAmount > booking.pricing.totalAmount) fail(400, 'Invalid refund override.');
      refundAmount = params.overrideRefundAmount; feeAmount = +(booking.pricing.totalAmount-refundAmount).toFixed(2);
    }
    return await db.transaction(async () => {
      // 1. Release booked inventory back to pool
      const current = new Date(booking.check_in_date);
      const end = new Date(booking.check_out_date);

      while (current < end) {
        const d = current.toISOString().split('T')[0];
        const key = `${booking.room_type_id}_${d}`;
        const inv = db.mem.date_inventories.get(key);
        if (inv) {
          inv.booked_count = Math.max(0, inv.booked_count - booking.rooms_count);
          inv.updated_at = new Date().toISOString();
        }
        current.setUTCDate(current.getUTCDate() + 1);
      }

      // 2. Process refund via adapter
      let refundRef = null;
      if (refundAmount > 0 && booking.payment_intent_id) {
        const refundResult = await PaymentAdapter.processRefund({
          transactionId: booking.payment_intent_id,
          amount: refundAmount,
          reason: params.reason || 'Customer cancellation'
        });
        refundRef = refundResult.refundReference;
      }

      // 3. Update reservation status
      booking.status = 'CANCELLED';
      booking.payment_status = refundAmount > 0 ? (feeAmount > 0 ? 'PARTIALLY_REFUNDED' : 'REFUNDED') : 'SUCCEEDED';
      booking.cancellation_reason = params.reason || 'Traveler requested cancellation';
      booking.cancellation_date = new Date().toISOString();
      booking.refund_amount = refundAmount;
      booking.refund_status = refundAmount > 0 ? 'PROCESSED' : 'NONE';
      booking.refund_reference = refundRef;
      booking.updated_at = new Date().toISOString();

      notify(booking.user_id, 'Booking cancelled', `${booking.booking_reference}: sandbox refund ${refundAmount.toFixed(2)} ${booking.pricing.currency}.`, booking.id);
      // 4. Audit Log
      db.mem.audit_logs.set(uuidv4(), {
        id: uuidv4(),
        entity_type: 'RESERVATION',
        entity_id: booking.id,
        action: 'CANCEL_RESERVATION',
        actor_id: params.userId,
        actor_role: params.role,
        previous_state: { status: 'CONFIRMED' },
        new_state: { status: 'CANCELLED', refund_amount: refundAmount, fee_amount: feeAmount },
        timestamp: new Date().toISOString()
      });

      return {
        booking,
        refundAmount,
        cancellationFee: feeAmount,
        refundReference: refundRef,
        isFreeCancellation: feeAmount === 0
      };
    });
  }

  static getVoucherData(reservationIdOrRef: string) {
    const booking = db.mem.reservations.get(reservationIdOrRef) || 
      Array.from(db.mem.reservations.values()).find(r => r.booking_reference === reservationIdOrRef);

    if (!booking) return null;

    const property = db.mem.properties.get(booking.property_id);
    const roomType = db.mem.room_types.get(booking.room_type_id);

    return {
      bookingReference: booking.booking_reference,
      status: booking.status,
      property: {
        title: property?.title || 'TripSphere Luxury Property',
        headline: property?.headline,
        address: `${property?.street}, ${property?.city}, ${property?.country}`,
        checkInTime: property?.check_in_time || '15:00',
        checkOutTime: property?.check_out_time || '11:00',
        heroImage: property?.hero_image
      },
      room: {
        name: roomType?.name || 'Luxury Suite',
        bedConfig: roomType?.bed_config || '1 King Bed',
        roomSizeSqM: roomType?.room_size_sqm || 80
      },
      stay: {
        checkInDate: booking.check_in_date,
        checkOutDate: booking.check_out_date,
        nightsCount: booking.pricing.nightsCount,
        roomsCount: booking.rooms_count,
        guestsCount: booking.guests_count
      },
      guest: booking.guest_details,
      pricing: booking.pricing,
      paymentIntentId: booking.payment_intent_id,
      issuedAt: booking.created_at
    };
  }
}

for (const name of ['confirmReservation', 'cancelReservation'] as const) {
  const original = ReservationService[name] as Function;
  (ReservationService as any)[name] = async (...args: any[]) => { await InventoryService.cleanExpiredHolds(); return db.transaction(() => original.apply(ReservationService, args)); };
}
