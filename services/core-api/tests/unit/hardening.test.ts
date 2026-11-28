import { checkInInstant } from '../../src/services/timezone';
import { db } from '../../src/db/postgres';
import { seedDatabase } from '../../src/db/seed';
import { PricingServiceAdapter } from '../../src/services/pricingServiceAdapter';
import { InventoryService } from '../../src/services/inventoryService';
import { ReservationService } from '../../src/services/reservationService';
import { PropertyController } from '../../src/controllers/propertyController';
describe('Timezone, rollback and upstream outage regressions', () => {
  test.each([
    ['2030-01-15','Asia/Tokyo','2030-01-15T06:00:00.000Z'],
    ['2030-07-15','Europe/Athens','2030-07-15T12:00:00.000Z'],
    ['2030-01-15','Europe/Athens','2030-01-15T13:00:00.000Z'],
    ['2030-07-15','Europe/Zurich','2030-07-15T13:00:00.000Z'],
  ])('check-in civil time honors %s %s', (date, zone, expected) => {
    expect(checkInInstant(date,'15:00',zone).toISOString()).toBe(expected);
  });
  test('a failed transaction deeply restores existing inventory', async () => {
    db.mem.date_inventories.set('rollback-test',{id:'rollback-test',held_count:1});
    await expect(db.transaction(async () => { db.mem.date_inventories.get('rollback-test').held_count=99; throw new Error('injected failure'); })).rejects.toThrow('injected failure');
    expect(db.mem.date_inventories.get('rollback-test').held_count).toBe(1);
  });
  test('a production provider outage never produces an invented price', async () => {
    const original = process.env.NODE_ENV;
    const fetch = jest.spyOn(global,'fetch').mockRejectedValue(new Error('injected outage'));
    process.env.NODE_ENV='production';
    try { await expect(PricingServiceAdapter.calculatePrice({basePricePerNight:100,checkInDate:'2030-01-01',checkOutDate:'2030-01-04'})).rejects.toMatchObject({status:503,code:'PRICING_UNAVAILABLE'}); }
    finally { process.env.NODE_ENV=original; fetch.mockRestore(); }
  });
  test('recommended search falls back to database ranking when FastAPI is unavailable', async () => {
    await seedDatabase();
    const original = process.env.NODE_ENV;
    const fetchSpy = jest.spyOn(global, 'fetch').mockRejectedValue(new Error('recommendation outage'));
    process.env.NODE_ENV = 'production';
    const json = jest.fn();
    const res: any = { json };
    const next = jest.fn();
    try {
      await PropertyController.listProperties({ query: { sort: 'recommended' } } as any, res, next);
      expect(next).not.toHaveBeenCalled();
      expect(json).toHaveBeenCalledTimes(1);
      const body = json.mock.calls[0][0];
      expect(body.success).toBe(true);
      expect(body.data.length).toBeGreaterThanOrEqual(5);
      expect(body.meta.recommendationSource).toBe('database_fallback');
      expect(body.data.every((p: any) => p.roomsCount > 0 && p.startingPrice > 0)).toBe(true);
    } finally {
      process.env.NODE_ENV = original;
      fetchSpy.mockRestore();
    }
  });
  test('zero or invalid pricing cannot create a hold or confirm a reservation', async () => {
    await seedDatabase();
    await expect(InventoryService.createHold({
      roomTypeId: 'room-kyoto-pavilion',
      userId: '11111111-1111-4111-8111-111111111111',
      idempotencyKey: 'invalid-price-hold-1',
      checkInDate: '2030-02-01',
      checkOutDate: '2030-02-03',
      roomsCount: 1,
      quotedPricePerNight: 0,
      quotedTaxAmount: 0,
      quotedTotalAmount: 0
    })).rejects.toMatchObject({ status: 400, code: 'INVALID_PRICING' });

    db.mem.inventory_holds.set('hold-zero-price', {
      id: 'hold-zero-price',
      room_type_id: 'room-kyoto-pavilion',
      user_id: '11111111-1111-4111-8111-111111111111',
      idempotency_key: 'zero-hold-idem',
      check_in_date: '2030-02-01',
      check_out_date: '2030-02-03',
      rooms_count: 1,
      expires_at: new Date(Date.now() + 600000).toISOString(),
      status: 'ACTIVE',
      quoted_price_per_night: 0,
      quoted_tax_amount: 0,
      quoted_total_amount: 0,
      pricing: { totalAmount: 0 },
      currency: 'USD'
    });
    await expect(ReservationService.confirmReservation({
      holdId: 'hold-zero-price',
      userId: '11111111-1111-4111-8111-111111111111',
      idempotencyKey: 'zero-pay-idem',
      guestDetails: { fullName: 'Test User', email: 'test@example.com', phone: '+15550101010' }
    })).rejects.toMatchObject({ status: 400, code: 'INVALID_PRICING' });
  });
});
