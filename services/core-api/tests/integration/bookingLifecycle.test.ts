const futureDate = (offset: number) => new Date(Date.now() + offset * 86400000).toISOString().slice(0,10);
import request from 'supertest';
import { app } from '../../src/app';
import { seedDatabase } from '../../src/db/seed';

describe('Booking End-to-End Lifecycle Integration', () => {
  let travelerToken: string;
  let travelerId: string;
  let holdId: string;
  let reservationId: string;
  let bookingRef: string;

  beforeAll(async () => {
    await seedDatabase();

    // Login as traveler
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'traveler@tripsphere.travel',
        password: 'Password123!'
      });

    expect(res.status).toBe(200);
    travelerToken = res.body.data.token;
    travelerId = res.body.data.user.id;
  });

  test('1. Search properties in Kyoto', async () => {
    const res = await request(app)
      .get('/api/v1/properties?destination=Kyoto');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.data[0].city).toBe('Kyoto');
  });

  test('2. Get property details with rooms and rate plans', async () => {
    const res = await request(app)
      .get('/api/v1/properties/prop-kyoto-zenith');

    expect(res.status).toBe(200);
    expect(res.body.data.title).toBe('Aman Kyoto Sanctuary & Forest Ryokan');
    expect(res.body.data.rooms.length).toBeGreaterThan(0);
  });

  test('3. Create 15-minute inventory hold', async () => {
    const res = await request(app)
      .post('/api/v1/inventory/hold')
      .set('Authorization', `Bearer ${travelerToken}`)
      .send({
        roomTypeId: 'room-kyoto-pavilion',
        checkInDate: futureDate(30),
        checkOutDate: futureDate(31),
        roomsCount: 1,
        guestsCount: 2
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.holdId).toBeDefined();
    expect(res.body.data.remainingSeconds).toBeGreaterThan(800);
    holdId = res.body.data.holdId;
  });

  test('4. Confirm reservation with sandbox payment', async () => {
    const res = await request(app)
      .post('/api/v1/reservations/confirm')
      .set('Authorization', `Bearer ${travelerToken}`)
      .send({
        holdId,
        idempotencyKey: `idem_pay_test_${Date.now()}`,
        guestDetails: {
          fullName: 'Elena Rostova',
          email: 'traveler@tripsphere.travel',
          phone: '+1 555-019-2831',
          specialRequests: 'Celebrating anniversary'
        },
        paymentDetails: {
          cardNumber: '4242 4242 4242 4242',
          cardExpMonth: '12',
          cardExpYear: '2028',
          cardCvc: '123'
        }
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('CONFIRMED');
    expect(res.body.data.booking_reference).toMatch(/^TS-\d{4}-/);
    reservationId = res.body.data.id;
    bookingRef = res.body.data.booking_reference;
  });

  test('5. Retrieve booking itinerary & voucher payload', async () => {
    const res = await request(app)
      .get(`/api/v1/reservations/voucher/${bookingRef}`).set('Authorization', `Bearer ${travelerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.bookingReference).toBe(bookingRef);
    expect(res.body.data.property.title).toBe('Aman Kyoto Sanctuary & Forest Ryokan');
    expect(res.body.data.guest.fullName).toBe('Elena Rostova');
  });

  test('6. Cancel reservation & verify refund processing', async () => {
    const res = await request(app)
      .post(`/api/v1/reservations/${reservationId}/cancel`)
      .set('Authorization', `Bearer ${travelerToken}`)
      .send({
        reason: 'Change of schedule'
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.booking.status).toBe('CANCELLED');
    expect(res.body.data.refundAmount).toBeGreaterThan(0);
  });
});
