import request from 'supertest';
import { app } from '../../src/app';
import { seedDatabase } from '../../src/db/seed';

describe('Assessment 04: RBAC & Security Boundary Enforcement', () => {
  let travelerToken: string;
  let managerToken: string;
  let supportToken: string;
  let adminToken: string;

  beforeAll(async () => {
    await seedDatabase();

    // Login Traveler
    const tRes = await request(app).post('/api/v1/auth/login').send({
      email: 'traveler@tripsphere.travel',
      password: 'Password123!'
    });
    travelerToken = tRes.body.data.token;

    // Login Property Manager
    const mRes = await request(app).post('/api/v1/auth/login').send({
      email: 'manager@tripsphere.travel',
      password: 'Password123!'
    });
    managerToken = mRes.body.data.token;

    // Login Support Agent
    const sRes = await request(app).post('/api/v1/auth/login').send({
      email: 'support@tripsphere.travel',
      password: 'Password123!'
    });
    supportToken = sRes.body.data.token;

    // Login Admin
    const aRes = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@tripsphere.travel',
      password: 'Password123!'
    });
    adminToken = aRes.body.data.token;
  });

  test('Traveler cannot access Platform Admin analytics (403 Forbidden)', async () => {
    const res = await request(app)
      .get('/api/v1/admin/analytics')
      .set('Authorization', `Bearer ${travelerToken}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  test('Property Manager cannot access Platform Admin analytics (403 Forbidden)', async () => {
    const res = await request(app)
      .get('/api/v1/admin/analytics')
      .set('Authorization', `Bearer ${managerToken}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  test('Platform Admin can access platform analytics', async () => {
    const res = await request(app)
      .get('/api/v1/admin/analytics')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.metrics.registeredUsersCount).toBeGreaterThan(0);
  });

  test('Support Agent can search all reservations across system', async () => {
    const res = await request(app)
      .get('/api/v1/support/reservations')
      .set('Authorization', `Bearer ${supportToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
  });

  test('Traveler cannot cancel another user\'s reservation (Ownership IDOR defense)', async () => {
    // Register another traveler
    const regRes = await request(app).post('/api/v1/auth/register').send({
      email: 'hacker@example.com',
      password: 'Password123!',
      fullName: 'Intruder'
    });
    const intruderToken = regRes.body.data.token;

    // Attempt to cancel Elena's booking
    const res = await request(app)
      .post('/api/v1/reservations/res-sample-kyoto-01/cancel')
      .set('Authorization', `Bearer ${intruderToken}`)
      .send({ reason: 'Malicious cancellation' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});
