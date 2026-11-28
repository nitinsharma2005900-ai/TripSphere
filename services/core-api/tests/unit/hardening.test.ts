import { checkInInstant } from '../../src/services/timezone';
import { db } from '../../src/db/postgres';
import { PricingServiceAdapter } from '../../src/services/pricingServiceAdapter';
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
});
