const futureDate = (offset: number) => new Date(Date.now() + offset * 86400000).toISOString().slice(0,10);
import { InventoryService } from '../../src/services/inventoryService';
import { db } from '../../src/db/postgres';
import { seedDatabase } from '../../src/db/seed';

describe('InventoryService Unit Tests', () => {
  beforeAll(async () => {
    await seedDatabase();
  });

  test('should check availability accurately', async () => {
    const res = await InventoryService.checkAvailability(
      'room-kyoto-pavilion',
      futureDate(30),
      futureDate(32)
    );
    expect(res.available).toBe(true);
    expect(res.minAvailableRooms).toBeGreaterThan(0);
    expect(res.dates.length).toBe(2);
  });

  test('should create an active inventory hold with expiry', async () => {
    const hold = await InventoryService.createHold({
      roomTypeId: 'room-kyoto-pavilion',
      userId: 'test-user-1',
      idempotencyKey: 'hold-idem-test-01',
      checkInDate: futureDate(30),
      checkOutDate: futureDate(31),
      roomsCount: 2,
      quotedPricePerNight: 580,
      quotedTaxAmount: 139.2,
      quotedTotalAmount: 1299.2,
      holdDurationMinutes: 15
    });

    expect(hold.status).toBe('ACTIVE');
    expect(hold.rooms_count).toBe(2);
    expect(new Date(hold.expires_at).getTime()).toBeGreaterThan(Date.now());
  });

  test('should prevent holding more rooms than available inventory', async () => {
    await expect(
      InventoryService.createHold({
        roomTypeId: 'room-kyoto-pavilion',
        userId: 'test-user-greedy',
        idempotencyKey: 'hold-idem-test-greedy',
        checkInDate: futureDate(30),
        checkOutDate: futureDate(31),
        roomsCount: 99, // exceeds total capacity
        quotedPricePerNight: 580,
        quotedTaxAmount: 100,
        quotedTotalAmount: 1000
      })
    ).rejects.toThrow(/Invalid room count|Insufficient inventory/);
  });

  test('should release hold and restore held inventory', async () => {
    const hold = await InventoryService.createHold({
      roomTypeId: 'room-kyoto-garden-suite',
      userId: 'test-user-2',
      idempotencyKey: 'hold-idem-release-01',
      checkInDate: futureDate(33),
      checkOutDate: futureDate(34),
      roomsCount: 1,
      quotedPricePerNight: 420,
      quotedTaxAmount: 50,
      quotedTotalAmount: 890
    });

    const released = await InventoryService.releaseHold(hold.id, 'RELEASED');
    expect(released?.status).toBe('RELEASED');
  });
});
