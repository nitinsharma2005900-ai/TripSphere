import { Router } from 'express';
import { createHmac, timingSafeEqual, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { db } from '../db/postgres';
import { fail } from '../config';
import { authenticate, requireRole } from '../middleware/auth';
export const operations = Router();
operations.get('/destinations', (req, res) => {
  const places = new Map<string, any>();
  for (const p of db.mem.properties.values()) {
    if (!p.is_active) continue;
    const key = `${p.city},${p.country}`;
    if (!places.has(key)) places.set(key, { city: p.city, country: p.country, rates: [], properties: 0, scores: [], hero_image: p.hero_image });
    const place = places.get(key); place.properties++; place.scores.push(p.guest_review_score);
    place.rates.push(...Array.from(db.mem.room_types.values()).filter(r => r.property_id === p.id).map(r => r.base_price_per_night));
  }
  res.json({ success: true, data: Array.from(places.values()).map(d => ({ city: d.city, country: d.country,
    average_daily_rate: d.rates.length ? (d.rates.reduce((a:number,b:number) => a+b,0)/d.rates.length).toFixed(2) : '0.00',
    total_properties: d.properties, demand_index: null, popularity_score: +(d.scores.reduce((a:number,b:number) => a+b,0)/d.scores.length).toFixed(1),
    best_season: 'Sample destination', hero_image: d.hero_image })) });
});
operations.post('/payments/webhook', (req, res, next) => {
  try {
    const secret = process.env.SANDBOX_WEBHOOK_SECRET;
    if (!secret) fail(503, 'Sandbox callbacks are not configured.');
    const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body));
    const supplied = Buffer.from(String(req.headers['x-sandbox-signature'] || ''), 'hex');
    const expected = createHmac('sha256', secret).update(raw).digest();
    if (supplied.length !== expected.length || !timingSafeEqual(supplied,expected)) fail(401, 'Invalid callback signature.', 'INVALID_SIGNATURE');
    const input = z.object({ eventId: z.string().min(8).max(100), transactionId: z.string(), amount: z.number().positive(), currency: z.literal('USD'), status: z.literal('SUCCEEDED') }).parse(JSON.parse(raw.toString()));
    const payment = Array.from(db.mem.payment_records.values()).find(p => p.provider_transaction_id === input.transactionId);
    if (!payment || !['SUCCEEDED','REFUNDED'].includes(payment.status) || payment.amount !== input.amount || payment.currency !== input.currency) fail(409, 'Callback does not match the settled sandbox transaction.');
    const key = `webhook:${input.eventId}`;
    if (!db.mem.audit_logs.has(key)) db.mem.audit_logs.set(key, { id: key, entity_type: 'PAYMENT', entity_id: payment.id, action: 'RECONCILE_SANDBOX_CALLBACK', actor_id: 'sandbox', actor_role: 'SYSTEM', new_state: { eventId: input.eventId }, timestamp: new Date().toISOString() });
    res.json({ success: true, data: { reconciled: true } });
  } catch(err) { next(err); }
});
operations.get('/admin/reconciliation', authenticate, requireRole('PLATFORM_ADMINISTRATOR'), (req, res) => {
  const payments = Array.from(db.mem.payment_records.values());
  const bookings = Array.from(db.mem.reservations.values());
  res.json({ success: true, data: { provider: 'sandbox', orphanSettlements: payments.filter(p => p.status === 'SUCCEEDED' && !p.reservation_id).map(p => p.id),
    missingSettlements: bookings.filter(b => !payments.some(p => p.reservation_id === b.id && ['SUCCEEDED','REFUNDED'].includes(p.status))).map(b => b.id),
    negativeInventory: Array.from(db.mem.date_inventories.values()).filter(i => i.booked_count < 0 || i.held_count < 0 || i.booked_count+i.held_count > i.total_inventory).length } });
});
