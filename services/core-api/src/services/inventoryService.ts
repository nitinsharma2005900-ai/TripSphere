import { stayDates } from '../validation';
import { fail } from '../config';
import { randomUUID as uuidv4 } from 'node:crypto';
import { db } from '../db/postgres';

export class InventoryService {
  /**
   * Check availability for a room type across a date range.
   * Returns minimum available count and dates breakdown.
   */
  static async checkAvailability(roomTypeId: string, checkInDate: string, checkOutDate: string): Promise<{
    available: boolean;
    minAvailableRooms: number;
    dates: { date: string; available: number; total: number; booked: number; held: number; basePrice: number }[];
  }> {
    const dates: { date: string; available: number; total: number; booked: number; held: number; basePrice: number }[] = [];
    const current = new Date(checkInDate);
    const end = new Date(checkOutDate);

    stayDates(checkInDate, checkOutDate);
    await this.cleanExpiredHolds();
    let minAvailable = 999;
    const roomType = db.mem.room_types.get(roomTypeId);
    if (!roomType) fail(404, 'Room type not found.');
    const totalCapacity = roomType.total_rooms;

    while (current < end) {
      const dateStr = current.toISOString().split('T')[0];
      const key = `${roomTypeId}_${dateStr}`;
      let inv = db.mem.date_inventories.get(key);

      if (!inv) {
        inv = {
          id: uuidv4(),
          room_type_id: roomTypeId,
          date: dateStr,
          total_inventory: totalCapacity,
          booked_count: 0,
          held_count: 0,
          base_price: roomType?.base_price_per_night || 300,
          is_active: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        };
        db.mem.date_inventories.set(key, inv);
      }

      const available = Math.max(0, inv.total_inventory - (inv.booked_count + inv.held_count));
      if (available < minAvailable) {
        minAvailable = available;
      }

      dates.push({
        date: dateStr,
        available,
        total: inv.total_inventory,
        booked: inv.booked_count,
        held: inv.held_count,
        basePrice: inv.base_price
      });

      current.setUTCDate(current.getUTCDate() + 1);
    }

    return {
      available: minAvailable > 0,
      minAvailableRooms: minAvailable === 999 ? 0 : minAvailable,
      dates
    };
  }

  /**
   * Assessment 07: Atomic inventory hold with 15-minute countdown.
   * Locks held inventory to prevent concurrent double-booking.
   */
  static async createHold(params: {
    roomTypeId: string;
    userId: string;
    idempotencyKey: string;
    checkInDate: string;
    checkOutDate: string;
    roomsCount: number;
    quotedPricePerNight: number;
    quotedTaxAmount: number;
    quotedTotalAmount: number;
    ratePlanId?: string;
    holdDurationMinutes?: number;
    pricing?: any;
    guestsCount?: number;
    promoCode?: string;
  }) {
    stayDates(params.checkInDate, params.checkOutDate);
    if (!Number.isInteger(params.roomsCount) || params.roomsCount < 1 || params.roomsCount > 20) fail(400, 'Invalid room count.');
    if (!Number.isFinite(params.quotedTotalAmount) || params.quotedTotalAmount <= 0) fail(400, 'Valid pricing is required to lock an inventory hold.', 'INVALID_PRICING');
    await this.cleanExpiredHolds();
    // 1. Check idempotency
    const existingHold = Array.from(db.mem.inventory_holds.values()).find(
      h => h.idempotency_key === params.idempotencyKey
    );
    if (existingHold) {
      if (existingHold.user_id !== params.userId || existingHold.room_type_id !== params.roomTypeId || existingHold.check_in_date !== params.checkInDate || existingHold.check_out_date !== params.checkOutDate || existingHold.rooms_count !== params.roomsCount) fail(409, 'Idempotency key already used for a different request.');
      if (existingHold.status !== 'ACTIVE') fail(409, 'This hold has ended. Start a new booking.');
      return existingHold;
    }

    // 2. Perform atomic transaction
    return await db.transaction(async () => {
      // Verify room type exists
      const roomType = db.mem.room_types.get(params.roomTypeId);
      if (!roomType) {
        throw new Error(`Room type ${params.roomTypeId} not found`);
      }

      // Check dates availability
      const current = new Date(params.checkInDate);
      const end = new Date(params.checkOutDate);

      // Verify all nights have enough rooms
      const daysToCheck: string[] = [];
      while (current < end) {
        daysToCheck.push(current.toISOString().split('T')[0]);
        current.setUTCDate(current.getUTCDate() + 1);
      }

      for (const d of daysToCheck) {
        const key = `${params.roomTypeId}_${d}`;
        let inv = db.mem.date_inventories.get(key);
        if (!inv) {
          inv = {
            id: uuidv4(),
            room_type_id: params.roomTypeId,
            date: d,
            total_inventory: roomType.total_rooms,
            booked_count: 0,
            held_count: 0,
            base_price: roomType.base_price_per_night,
            is_active: true,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          };
          db.mem.date_inventories.set(key, inv);
        }

        const available = inv.total_inventory - (inv.booked_count + inv.held_count);
        if (available < params.roomsCount) {
          throw new Error(`Insufficient inventory on date ${d}. Requested: ${params.roomsCount}, Available: ${available}`);
        }
      }

      // Lock inventory: increment held_count
      for (const d of daysToCheck) {
        const key = `${params.roomTypeId}_${d}`;
        const inv = db.mem.date_inventories.get(key)!;
        inv.held_count += params.roomsCount;
        inv.updated_at = new Date().toISOString();
      }

      // Create Hold record (15 minutes default expiry)
      const durationMins = params.holdDurationMinutes || 15;
      const expiresAt = new Date(Date.now() + durationMins * 60 * 1000).toISOString();

      const hold = {
        id: uuidv4(),
        room_type_id: params.roomTypeId,
        user_id: params.userId,
        idempotency_key: params.idempotencyKey,
        check_in_date: params.checkInDate,
        check_out_date: params.checkOutDate,
        rooms_count: params.roomsCount,
        expires_at: expiresAt,
        status: 'ACTIVE' as const,
        rate_plan_id: params.ratePlanId || null,
        quoted_price_per_night: params.quotedPricePerNight,
        quoted_tax_amount: params.quotedTaxAmount,
        quoted_total_amount: params.quotedTotalAmount,
        pricing: params.pricing || null,
        guests_count: params.guestsCount || 2,
        promo_code: params.promoCode || null,
        currency: 'USD',
        created_at: new Date().toISOString()
      };

      db.mem.inventory_holds.set(hold.id, hold);
      return hold;
    });
  }

  /**
   * Release an inventory hold (explicit cancellation or timeout).
   */
  static async releaseHold(holdId: string, reason: string = 'EXPIRED') {
    return await db.transaction(async () => {
      const hold = db.mem.inventory_holds.get(holdId);
      if (!hold || hold.status !== 'ACTIVE') {
        return hold;
      }

      const current = new Date(hold.check_in_date);
      const end = new Date(hold.check_out_date);

      while (current < end) {
        const d = current.toISOString().split('T')[0];
        const key = `${hold.room_type_id}_${d}`;
        const inv = db.mem.date_inventories.get(key);
        if (inv) {
          inv.held_count = Math.max(0, inv.held_count - hold.rooms_count);
          inv.updated_at = new Date().toISOString();
        }
        current.setUTCDate(current.getUTCDate() + 1);
      }

      hold.status = reason === 'CONFIRMED' ? 'CONFIRMED' : (reason === 'RELEASED' ? 'RELEASED' : 'EXPIRED');
      return hold;
    });
  }

  /**
   * Background sweep for expired holds.
   */
  static async cleanExpiredHolds(): Promise<number> {
    const now = new Date();
    let cleaned = 0;
    const activeHolds = Array.from(db.mem.inventory_holds.values()).filter(
      h => h.status === 'ACTIVE' && new Date(h.expires_at) < now
    );

    for (const h of activeHolds) {
      await this.releaseHold(h.id, 'EXPIRED');
      cleaned++;
    }

    return cleaned;
  }
}

// Every domain entry point uses the same durable unit of work, including workers.
for (const name of ['checkAvailability', 'createHold', 'releaseHold', 'cleanExpiredHolds'] as const) {
  const original = InventoryService[name] as Function;
  (InventoryService as any)[name] = (...args: any[]) => db.transaction(() => original.apply(InventoryService, args));
}
