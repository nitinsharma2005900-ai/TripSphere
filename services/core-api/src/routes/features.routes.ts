import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import PDFDocument from 'pdfkit';
import { db } from '../db/postgres';
import { fail } from '../config';
import { authenticate, AuthenticatedRequest, requireRole, requireBookingOwnership } from '../middleware/auth';
import { InventoryService } from '../services/inventoryService';
import { PricingServiceAdapter } from '../services/pricingServiceAdapter';
import { ReservationService } from '../services/reservationService';
import { holdInput, stayDates } from '../validation';

export const features = Router();
const route = (fn: (req: AuthenticatedRequest, res: any) => any) => (req: any, res: any, next: any) => Promise.resolve().then(() => fn(req, res)).catch(next);
async function quote(body: any) {
  const input = holdInput.parse(body);
  const nights = stayDates(input.checkInDate, input.checkOutDate);
  const room = db.mem.room_types.get(input.roomTypeId);
  if (!room) fail(404, 'Room not found.');
  const plan = input.ratePlanId ? db.mem.rate_plans.get(input.ratePlanId) : null;
  if (input.ratePlanId && (!plan || plan.room_type_id !== room.id || nights < plan.min_nights)) fail(400, 'Rate plan does not apply to this stay.');
  if (input.guestsCount > room.max_guests * input.roomsCount) fail(400, 'Guest count exceeds room capacity.');
  return PricingServiceAdapter.calculatePrice({ basePricePerNight: room.base_price_per_night, ...input, ratePlanDiscountPercent: plan?.discount_percent || 0 });
}
features.post('/inventory/quote', route(async (req, res) => res.json({ success: true, data: await quote(req.body) })));
features.get('/inventory/holds/:holdId', authenticate, route(async (req, res) => {
  await InventoryService.cleanExpiredHolds();
  const hold = db.mem.inventory_holds.get(req.params.holdId);
  if (!hold) fail(404, 'Hold not found.');
  if (hold.user_id !== req.user!.id) fail(403, 'This hold belongs to another traveler.', 'FORBIDDEN');
  const room = db.mem.room_types.get(hold.room_type_id);
  res.json({ success: true, data: { ...hold, room, property: db.mem.properties.get(room.property_id) } });
}));
features.patch('/inventory/holds/:holdId', authenticate, route(async (req, res) => {
  const hold = db.mem.inventory_holds.get(req.params.holdId);
  if (!hold) fail(404, 'Hold not found.');
  if (hold.user_id !== req.user!.id) fail(403, 'This hold belongs to another traveler.', 'FORBIDDEN');
  if (hold.status !== 'ACTIVE' || Date.parse(hold.expires_at) <= Date.now()) fail(410, 'Hold expired.');
  const promoCode = z.string().max(30).parse(req.body.promoCode);
  const pricing = await quote({ roomTypeId: hold.room_type_id, checkInDate: hold.check_in_date, checkOutDate: hold.check_out_date,
    roomsCount: hold.rooms_count, guestsCount: hold.guests_count, ratePlanId: hold.rate_plan_id || undefined, promoCode });
  Object.assign(hold, { pricing, promo_code: promoCode || null, quoted_total_amount: pricing.totalAmount, quoted_tax_amount: pricing.taxAmount });
  res.json({ success: true, data: hold });
}));
features.get('/me/wishlist', authenticate, route((req, res) => {
  const items = Array.from(db.mem.wishlists.values()).filter(w => w.user_id === req.user!.id && w.active)
    .map(w => db.mem.properties.get(w.property_id)).filter(Boolean).map(p => ({ id: p.id, title: p.title, city: p.city, country: p.country,
      heroImage: p.hero_image, starRating: p.star_rating, guestReviewScore: p.guest_review_score,
      startingPrice: Math.min(...Array.from(db.mem.room_types.values()).filter(r => r.property_id === p.id).map(r => r.base_price_per_night)) }));
  res.json({ success: true, data: items });
}));
features.put('/me/wishlist/:propertyId', authenticate, route((req, res) => {
  if (!db.mem.properties.has(req.params.propertyId)) fail(404, 'Property not found.');
  const active = z.boolean().parse(req.body.active);
  const id = `${req.user!.id}:${req.params.propertyId}`;
  db.mem.wishlists.set(id, { id, user_id: req.user!.id, property_id: req.params.propertyId, active, created_at: new Date().toISOString() });
  res.json({ success: true, data: { active } });
}));
features.get('/me/notifications', authenticate, route((req, res) => {
  res.json({ success: true, data: Array.from(db.mem.notifications.values()).filter(n => n.user_id === req.user!.id).sort((a,b) => b.created_at.localeCompare(a.created_at)) });
}));
features.patch('/me/notifications/:id', authenticate, route((req, res) => {
  const item = db.mem.notifications.get(req.params.id);
  if (!item || item.user_id !== req.user!.id) fail(404, 'Notification not found.');
  item.read = true;
  res.json({ success: true, data: item });
}));
features.get('/me/itinerary', authenticate, route((req, res) => {
  res.json({ success: true, data: Array.from(db.mem.reservations.values()).filter(r => r.user_id === req.user!.id)
    .sort((a,b) => a.check_in_date.localeCompare(b.check_in_date)).map(r => ({ ...r, property: db.mem.properties.get(r.property_id) })) });
}));
features.get('/reservations/:id/pdf', authenticate, requireBookingOwnership, route(async (req, res) => {
  const v = ReservationService.getVoucherData(req.params.id);
  if (!v) fail(404, 'Booking not found.');
  const doc = new PDFDocument({ size: 'A4', margin: 48 });
  const chunks: Buffer[] = [];
  const output = new Promise<Buffer>((resolve, reject) => { doc.on('data', c => chunks.push(c)); doc.on('end', () => resolve(Buffer.concat(chunks))); doc.on('error', reject); });
  doc.fontSize(28).fillColor('#13392f').text('TripSphere');
  doc.fontSize(14).text('Booking voucher - sandbox payment');
  doc.moveDown().fontSize(12);
  for (const line of [v.bookingReference, `Status: ${v.status}`, v.property.title, v.property.address,
    `Room: ${v.room.name}`, `Stay: ${v.stay.checkInDate} to ${v.stay.checkOutDate}`,
    `${v.stay.nightsCount} nights / ${v.stay.roomsCount} rooms / ${v.stay.guestsCount} guests`,
    `Guest: ${v.guest.fullName}`, `Email: ${v.guest.email}`, `Room subtotal: ${v.pricing.roomSubtotal.toFixed(2)}`,
    `Discount: ${v.pricing.discountAmount.toFixed(2)}`, `Service fee: ${v.pricing.serviceFee.toFixed(2)}`,
    `Tax: ${v.pricing.taxAmount.toFixed(2)}`, `Total: ${v.pricing.totalAmount.toFixed(2)} ${v.pricing.currency}`,
    'Synthetic hotel inventory. No real payment was collected.']) doc.text(line).moveDown(0.5);
  doc.end();
  res.type('application/pdf').attachment(`${v.bookingReference}.pdf`).send(await output);
}));

features.use('/manager', authenticate, requireRole('PROPERTY_MANAGER', 'PLATFORM_ADMINISTRATOR'));
const ownedProperty = (req: AuthenticatedRequest) => {
  const property = db.mem.properties.get(req.params.propertyId);
  if (!property) fail(404, 'Property not found.');
  if (req.user!.role !== 'PLATFORM_ADMINISTRATOR' && property.manager_id !== req.user!.id) fail(403, 'Property access denied.', 'FORBIDDEN');
  return property;
};
features.get('/manager/properties', route((req, res) => res.json({ success: true, data: Array.from(db.mem.properties.values()).filter(p => req.user!.role === 'PLATFORM_ADMINISTRATOR' || p.manager_id === req.user!.id).map(p => ({...p, startingPrice: Math.min(...Array.from(db.mem.room_types.values()).filter(r => r.property_id===p.id).map(r=>r.base_price_per_night))})) })));
features.get('/manager/properties/:propertyId/inventory', route(async (req, res) => {
  ownedProperty(req);
  const start = String(req.query.start || new Date().toISOString().slice(0,10));
  const end = String(req.query.end || new Date(Date.parse(start) + 14 * 86400000).toISOString().slice(0,10));
  stayDates(start, end);
  const rooms = Array.from(db.mem.room_types.values()).filter(r => r.property_id === req.params.propertyId);
  const data = [];
  for (const room of rooms) data.push({ room, ...(await InventoryService.checkAvailability(room.id, start, end)) });
  res.json({ success: true, data });
}));
features.patch('/manager/properties/:propertyId/inventory', route(async (req, res) => {
  ownedProperty(req);
  const input = z.object({ roomTypeId: z.string(), date: z.string(), totalInventory: z.number().int().min(0).max(1000), basePrice: z.number().positive().max(100000) }).parse(req.body);
  const room = db.mem.room_types.get(input.roomTypeId);
  if (!room || room.property_id !== req.params.propertyId) fail(403, 'Room belongs to another property.');
  await InventoryService.checkAvailability(room.id, input.date, new Date(Date.parse(input.date) + 86400000).toISOString().slice(0,10));
  const inventory = db.mem.date_inventories.get(`${room.id}_${input.date}`)!;
  if (input.totalInventory < inventory.held_count + inventory.booked_count) fail(409, 'Capacity cannot be reduced below committed inventory.');
  Object.assign(inventory, { total_inventory: input.totalInventory, base_price: input.basePrice, updated_at: new Date().toISOString() });
  const id = randomUUID(); db.mem.audit_logs.set(id, { id, entity_type: 'INVENTORY', entity_id: inventory.id, action: 'UPDATE_INVENTORY', actor_id: req.user!.id, actor_role: req.user!.role, new_state: input, timestamp: new Date().toISOString() });
  res.json({ success: true, data: inventory });
}));
features.post('/properties/:propertyId/rooms', authenticate, requireRole('PROPERTY_MANAGER', 'PLATFORM_ADMINISTRATOR'), route((req, res) => {
  ownedProperty(req);
  const input = z.object({ name: z.string().trim().min(2).max(150), code: z.string().min(2).max(50), description: z.string().max(2000).default(''), maxGuests: z.number().int().min(1).max(20), bedConfig: z.string().min(1).max(100), roomSizeSqM: z.number().int().positive(), totalRooms: z.number().int().min(1).max(1000), basePricePerNight: z.number().positive().max(100000) }).parse(req.body);
  if (Array.from(db.mem.room_types.values()).some(r => r.property_id === req.params.propertyId && r.code === input.code)) fail(409, 'Room code already exists in this property.');
  const room = { id: randomUUID(), property_id: req.params.propertyId, name: input.name, code: input.code, description: input.description,
    max_guests: input.maxGuests, bed_config: input.bedConfig, room_size_sqm: input.roomSizeSqM, total_rooms: input.totalRooms,
    base_price_per_night: input.basePricePerNight, currency: 'USD', images: [], features: [], created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
  db.mem.room_types.set(room.id, room);
  res.status(201).json({ success: true, data: room });
}));
features.get('/reports/bookings.csv', authenticate, requireRole('PROPERTY_MANAGER', 'BOOKING_SUPPORT_AGENT', 'PLATFORM_ADMINISTRATOR'), route((req, res) => {
  const rows = Array.from(db.mem.reservations.values()).filter(r => req.user!.role !== 'PROPERTY_MANAGER' || db.mem.properties.get(r.property_id)?.manager_id === req.user!.id);
  const csv = (value: any) => `"${String(value ?? '').replace(/^[=+@-]/, "'").replace(/"/g, '""')}"`;
  res.type('text/csv').attachment('tripsphere-bookings.csv').send(['Reference,Check-in,Check-out,Status,Payment,Total,Refund', ...rows.map(r => [r.booking_reference,r.check_in_date,r.check_out_date,r.status,r.payment_status,r.pricing.totalAmount,r.refund_amount].map(csv).join(','))].join('\r\n'));
}));
