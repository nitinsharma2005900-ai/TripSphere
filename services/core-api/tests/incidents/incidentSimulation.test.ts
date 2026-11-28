const futureDate = (offset: number) => new Date(Date.now() + offset * 86400000).toISOString().slice(0,10);
import { InventoryService } from '../../src/services/inventoryService';
import { ReservationService } from '../../src/services/reservationService';
import { PaymentAdapter } from '../../src/services/paymentAdapter';
import { db } from '../../src/db/postgres';
import { seedDatabase } from '../../src/db/seed';

describe('Assessment 15: Travel Incident Simulations & Regression Tests', () => {
  beforeAll(async () => {
    await seedDatabase();
  });

  test('Incident 1 Regression: Prevent double booking under race conditions', async () => {
    // Room type: room-bali-river-villa has 10 rooms
    const checkIn = futureDate(30);
    const checkOut = futureDate(31);

    // Hold all 10 rooms
    const hold = await InventoryService.createHold({
      roomTypeId: 'room-bali-river-villa',
      userId: 'user-full-capacity',
      idempotencyKey: `bali-full-${Date.now()}`,
      checkInDate: checkIn,
      checkOutDate: checkOut,
      roomsCount: 10,
      quotedPricePerNight: 490,
      quotedTaxAmount: 500,
      quotedTotalAmount: 5000
    });
    expect(hold.status).toBe('ACTIVE');

    // Attempt to hold 1 more room (must be blocked)
    await expect(
      InventoryService.createHold({
        roomTypeId: 'room-bali-river-villa',
        userId: 'user-overflow',
        idempotencyKey: `bali-overflow-${Date.now()}`,
        checkInDate: checkIn,
        checkOutDate: checkOut,
        roomsCount: 1,
        quotedPricePerNight: 490,
        quotedTaxAmount: 50,
        quotedTotalAmount: 500
      })
    ).rejects.toThrow(/Insufficient inventory/);

    // Clean up
    await InventoryService.releaseHold(hold.id, 'RELEASED');
  });

  test('Incident 2 Regression: Stale inventory hold expiry and restoration', async () => {
    // Create hold with expired timestamp
    const hold = await InventoryService.createHold({
      roomTypeId: 'room-amalfi-terrace-suite',
      userId: 'user-timeout',
      idempotencyKey: `amalfi-stale-${Date.now()}`,
      checkInDate: futureDate(34),
      checkOutDate: futureDate(35),
      roomsCount: 2,
      quotedPricePerNight: 890,
      quotedTaxAmount: 400,
      quotedTotalAmount: 4000
    });

    // Artificially backdate hold expiry to 10 minutes ago
    hold.expires_at = new Date(Date.now() - 10 * 60 * 1000).toISOString();

    // Confirming expired hold must fail with expiration notice
    await expect(
      ReservationService.confirmReservation({
        holdId: hold.id,
        userId: 'user-timeout',
        idempotencyKey: `idem-confirm-stale-${Date.now()}`,
        guestDetails: {
          fullName: 'Test Stale',
          email: 'stale@test.com',
          phone: '123'
        }
      })
    ).rejects.toThrow(/expired/i);

    await InventoryService.cleanExpiredHolds();
    // Verify hold status changed to EXPIRED and inventory restored
    const updatedHold = db.mem.inventory_holds.get(hold.id);
    expect(updatedHold?.status).toBe('EXPIRED');
  });

  test('Incident 3 Regression: Duplicate payment idempotency protection', async () => {
    const key = `idem-test-duplicate-${Date.now()}`;
    const p1 = await PaymentAdapter.processPayment({
      amount: 500,
      currency: 'USD',
      idempotencyKey: key,
      cardNumber: '4242 4242 4242 4242'
    });
    expect(p1.success).toBe(true);
    const originalTx = p1.transactionId;

    // Second call with same idempotency key
    const p2 = await PaymentAdapter.processPayment({
      amount: 500,
      currency: 'USD',
      idempotencyKey: key,
      cardNumber: '4242 4242 4242 4242'
    });
    expect(p2.success).toBe(true);
    expect(p2.transactionId).toBe(originalTx); // Reuses existing transaction
  });

  test('Incident 4 Regression: Payment failure must not leave a confirmed booking', async () => {
    const hold = await InventoryService.createHold({
      roomTypeId: 'room-kyoto-garden-suite',
      userId: 'user-declined',
      idempotencyKey: `kyoto-declined-${Date.now()}`,
      checkInDate: futureDate(32),
      checkOutDate: futureDate(33),
      roomsCount: 1,
      quotedPricePerNight: 420,
      quotedTaxAmount: 80,
      quotedTotalAmount: 920
    });

    // Provide card ending in 0002 (simulates declined card)
    await expect(
      ReservationService.confirmReservation({
        holdId: hold.id,
        userId: 'user-declined',
        idempotencyKey: `pay-declined-${Date.now()}`,
        guestDetails: {
          fullName: 'Declined User',
          email: 'declined@test.com',
          phone: '123'
        },
        paymentDetails: {
          cardNumber: '4000 0000 0000 0002'
        }
      })
    ).rejects.toThrow(/Payment failed/);

    // Verify no reservation was saved
    const allReservations = Array.from(db.mem.reservations.values());
    const ghost = allReservations.find(r => r.hold_id === hold.id);
    expect(ghost).toBeUndefined();
  });
});
