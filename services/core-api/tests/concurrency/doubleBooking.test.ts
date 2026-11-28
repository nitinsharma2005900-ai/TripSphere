const futureDate = (offset: number) => new Date(Date.now() + offset * 86400000).toISOString().slice(0,10);
import { InventoryService } from '../../src/services/inventoryService';
import { db } from '../../src/db/postgres';
import { seedDatabase } from '../../src/db/seed';

describe('Assessment 07 & Capstone Challenge: Concurrency & Double Booking Protection', () => {
  beforeAll(async () => {
    await seedDatabase();
  });

  test('should prevent double booking when simultaneous holds exceed available room capacity', async () => {
    // Room type: room-santorini-pool-suite has total 5 rooms
    const checkIn = futureDate(30);
    const checkOut = futureDate(31);

    // 1. Hold 3 rooms by User A
    const holdA = await InventoryService.createHold({
      roomTypeId: 'room-santorini-pool-suite',
      userId: 'user-a',
      idempotencyKey: `sim-user-a-${Date.now()}`,
      checkInDate: checkIn,
      checkOutDate: checkOut,
      roomsCount: 3,
      quotedPricePerNight: 750,
      quotedTaxAmount: 200,
      quotedTotalAmount: 2500
    });
    expect(holdA.status).toBe('ACTIVE');

    // 2. Hold 2 rooms by User B (now 5/5 held)
    const holdB = await InventoryService.createHold({
      roomTypeId: 'room-santorini-pool-suite',
      userId: 'user-b',
      idempotencyKey: `sim-user-b-${Date.now()}`,
      checkInDate: checkIn,
      checkOutDate: checkOut,
      roomsCount: 2,
      quotedPricePerNight: 750,
      quotedTaxAmount: 150,
      quotedTotalAmount: 1800
    });
    expect(holdB.status).toBe('ACTIVE');

    // 3. User C attempts to hold 1 room for the overlapping dates (must fail with Insufficient inventory)
    await expect(
      InventoryService.createHold({
        roomTypeId: 'room-santorini-pool-suite',
        userId: 'user-c',
        idempotencyKey: `sim-user-c-${Date.now()}`,
        checkInDate: checkIn,
        checkOutDate: checkOut,
        roomsCount: 1,
        quotedPricePerNight: 750,
        quotedTaxAmount: 80,
        quotedTotalAmount: 900
      })
    ).rejects.toThrow(/Insufficient inventory/);

    // 4. Release User A's hold
    await InventoryService.releaseHold(holdA.id, 'RELEASED');

    // 5. User C tries again: now 3 rooms freed, so User C succeeds!
    const holdC = await InventoryService.createHold({
      roomTypeId: 'room-santorini-pool-suite',
      userId: 'user-c',
      idempotencyKey: `sim-user-c-retry-${Date.now()}`,
      checkInDate: checkIn,
      checkOutDate: checkOut,
      roomsCount: 1,
      quotedPricePerNight: 750,
      quotedTaxAmount: 80,
      quotedTotalAmount: 900
    });
    expect(holdC.status).toBe('ACTIVE');
    expect(holdC.rooms_count).toBe(1);
  });
});
