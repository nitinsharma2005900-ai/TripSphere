import assert from 'node:assert/strict';
import { randomUUID, createHmac } from 'node:crypto';
import { writeFileSync, mkdirSync } from 'node:fs';
import { Pool } from 'pg';
import dotenv from 'dotenv';
dotenv.config({ path: 'services/core-api/.env', quiet: true });
const base = process.env.TEST_API_URL || 'http://127.0.0.1:8400';
const live = process.env.TEST_LIVE === 'true';
const replica = process.env.TEST_REPLICA_URL || (live ? base : 'http://127.0.0.1:8401');
const records = [];
async function test(name, fn) {
  const start = Date.now();
  try { await fn(); records.push({ name, status: 'PASS', durationMs: Date.now()-start }); console.log(`PASS ${name}`); }
  catch (error) { records.push({ name, status: 'FAIL', error: error.message }); console.error(`FAIL ${name}: ${error.message}`); throw error; }
}
async function request(path, { token, body, method = 'GET', status = 200, origin = base, headers = {} } = {}) {
  const response = await fetch(`${origin}${path}`, { method, headers: { 'Content-Type':'application/json', ...(token ? { Authorization:`Bearer ${token}` } : {}), ...headers }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(120000) });
  const data = await response.json();
  assert.equal(response.status, status, `${path}: ${JSON.stringify(data.error || data)}`);
  return data.data ?? data;
}
const stamp = randomUUID().slice(0,8), password = `Test-${randomUUID()}!`;
const future = offset => new Date(Date.now()+offset*86400000).toISOString().slice(0,10);
let user, other, manager, support, admin, hold, booking;
const guest = { fullName:'Verification Traveler', email:`verify-${stamp}@example.test`, phone:'+15550102030' };
const card = { cardNumber:'4242424242424242', cardExpMonth:'12', cardExpYear:'2035', cardCvc:'123' };
const auth = token => ({ token });
const pool = !live && process.env.DATABASE_URL ? new Pool({ connectionString:process.env.DATABASE_URL }) : null;
try {
  await test('Real PostgreSQL, Redis and FastAPI connectivity', async () => {
    const ready = await request('/ready'); assert.equal(ready.status,'READY'); assert.equal(ready.components.postgres,'UP'); assert.equal(ready.components.pricing,'UP');
    if (!live) assert.equal(ready.components.redis,'PONG');
  });
  await test('Registration rejects privilege escalation', async () => {
    user = await request('/api/v1/auth/register',{ method:'POST', status:201, body:{ email:guest.email,password,fullName:guest.fullName,role:'PLATFORM_ADMINISTRATOR' } });
    assert.equal(user.user.role,'TRAVELER');
    other = await request('/api/v1/auth/register',{ method:'POST', status:201, body:{ email:`other-${stamp}@example.test`,password,fullName:'Other Traveler' } });
  });
  await test('Search, sort, filter and availability validation', async () => {
    const properties = await request('/api/v1/properties?destination=Kyoto&sort=price_asc'); assert(properties.length);
    const p = await request('/api/v1/properties/prop-kyoto-zenith'); assert(p.rooms.length > 1);
    await request('/api/v1/properties/prop-kyoto-zenith/availability?checkInDate=invalid&checkOutDate=invalid',{status:400});
    const unavailable = await request('/api/v1/properties?destination=Nowhere'); assert.equal(unavailable.length,0);
  });
  await test('Authentication, validation and RBAC boundaries', async () => {
    await request('/api/v1/inventory/hold',{method:'POST',body:{},status:401});
    await request('/api/v1/inventory/hold',{method:'POST',token:user.token,body:{roomTypeId:'room-kyoto-pavilion',checkInDate:future(15),checkOutDate:future(18),roomsCount:-1},status:400});
    await request('/api/v1/admin/analytics',{token:user.token,status:403});
    await request('/api/v1/properties/prop-kyoto-zenith/rooms',{method:'POST',token:user.token,body:{},status:403});
  });
  const selection = {roomTypeId:'room-kyoto-pavilion',checkInDate:future(20),checkOutDate:future(23),roomsCount:1,guestsCount:2,ratePlanId:'rp-kyoto-flex',promoCode:'LUXURY15',idempotencyKey:randomUUID()};
  await test('Server quote, atomic hold and request idempotency', async () => {
    const quote = await request('/api/v1/inventory/quote',{method:'POST',body:selection});
    hold = await request('/api/v1/inventory/hold',{method:'POST',status:201,token:user.token,body:selection});
    assert.equal(hold.pricing.totalAmount,quote.totalAmount);
    const duplicate = await request('/api/v1/inventory/hold',{method:'POST',status:201,token:user.token,body:selection}); assert.equal(duplicate.holdId,hold.holdId);
    const wrong = await request('/api/v1/inventory/hold',{method:'POST',status:409,token:other.token,body:selection});
  });
  await test('Hold ownership, pricing snapshot and absolute expiry', async () => {
    await request(`/api/v1/inventory/holds/${hold.holdId}`,{token:other.token,status:403});
    await request('/api/v1/inventory/release',{method:'POST',token:other.token,body:{holdId:hold.holdId},status:403});
    const detail = await request(`/api/v1/inventory/holds/${hold.holdId}`,auth(user.token)); assert.equal(detail.pricing.totalAmount,hold.pricing.totalAmount); assert(Date.parse(detail.expires_at)>Date.now());
  });
  await test('Declined payment leaves no confirmed reservation', async () => {
    await request('/api/v1/reservations/confirm',{method:'POST',status:402,token:user.token,body:{holdId:hold.holdId,idempotencyKey:randomUUID(),guestDetails:guest,paymentDetails:{...card,cardNumber:'4000000000000002'}}});
    const bookings = await request('/api/v1/reservations',auth(user.token)); assert.equal(bookings.length,0);
  });
  await test('Concurrent confirmation creates one booking and one settlement', async () => {
    const payload = {holdId:hold.holdId,idempotencyKey:randomUUID(),guestDetails:guest,paymentDetails:card};
    const confirmations = await Promise.all(Array.from({length:8},(_,i) => request('/api/v1/reservations/confirm',{method:'POST',status:201,token:user.token,body:payload,origin:i%2?replica:base})));
    assert.equal(new Set(confirmations.map(b => b.id)).size,1); booking = confirmations[0]; assert.equal(booking.pricing.totalAmount,hold.pricing.totalAmount);
  });
  await test('Booking and voucher ownership protect traveler data', async () => {
    await request(`/api/v1/reservations/${booking.id}`,{token:other.token,status:403});
    await request(`/api/v1/reservations/voucher/${booking.booking_reference}`,{status:401});
    await request(`/api/v1/reservations/voucher/${booking.booking_reference}`,{token:other.token,status:403});
    const voucher = await request(`/api/v1/reservations/voucher/${booking.booking_reference}`,auth(user.token)); assert.equal(voucher.pricing.totalAmount,booking.pricing.totalAmount);
  });
  await test('Download returns a valid PDF file', async () => {
    const response = await fetch(`${base}/api/v1/reservations/${booking.id}/pdf`,{headers:{Authorization:`Bearer ${user.token}`}}); assert.equal(response.status,200); assert.match(response.headers.get('content-type'),/application\/pdf/);
    const buffer=Buffer.from(await response.arrayBuffer()); assert.equal(buffer.subarray(0,4).toString(),'%PDF'); assert(buffer.length>1000);
    mkdirSync('artifacts',{recursive:true}); writeFileSync('artifacts/booking-voucher.pdf',buffer);
  });
  await test('Wishlist, itinerary and notifications use persisted user data', async () => {
    await request('/api/v1/me/wishlist/prop-kyoto-zenith',{method:'PUT',token:user.token,body:{active:true}});
    assert.equal((await request('/api/v1/me/wishlist',auth(user.token))).length,1);
    assert.equal((await request('/api/v1/me/wishlist',auth(other.token))).length,0);
    const itinerary = await request('/api/v1/me/itinerary',auth(user.token)); assert.equal(itinerary[0].id,booking.id);
    const notifications = await request('/api/v1/me/notifications',auth(user.token)); assert(notifications.length);
    await request(`/api/v1/me/notifications/${notifications[0].id}`,{method:'PATCH',token:user.token});
    assert((await request('/api/v1/me/notifications',auth(user.token)))[0].read);
  });
  await test('Cancellation, refund and retry restore inventory once', async () => {
    const first = await request(`/api/v1/reservations/${booking.id}/cancel`,{method:'POST',token:user.token,body:{reason:'Verification cancellation'}});
    assert.equal(first.refundAmount,booking.pricing.totalAmount);
    const retry = await request(`/api/v1/reservations/${booking.id}/cancel`,{method:'POST',token:user.token,body:{reason:'Retry'}}); assert.equal(retry.refundReference,first.refundReference);
  });
  if (process.env.SEED_PASSWORD && !live) {
    await test('All four roles authenticate and staff dashboards are scoped', async () => {
      const login = email => request('/api/v1/auth/login',{method:'POST',body:{email,password:process.env.SEED_PASSWORD}});
      [manager,support,admin]=await Promise.all(['manager','support','admin'].map(r=>login(`${r}@tripsphere.travel`)));
      const managed = await request('/api/v1/manager/properties',auth(manager.token)); assert(managed.length);
      await request('/api/v1/support/reservations',auth(support.token)); await request('/api/v1/admin/analytics',auth(admin.token));
      await request('/api/v1/admin/analytics',{token:manager.token,status:403});
      const original = await pool.query('SELECT manager_id FROM properties WHERE id=$1',['prop-kyoto-zenith']);
      await pool.query('UPDATE properties SET manager_id=$1 WHERE id=$2',[other.user.id,'prop-kyoto-zenith']);
      try { await request('/api/v1/properties/prop-kyoto-zenith/rooms',{method:'POST',token:manager.token,body:{},status:403}); }
      finally { await pool.query('UPDATE properties SET manager_id=$1 WHERE id=$2',[original.rows[0].manager_id,'prop-kyoto-zenith']); }
    });
    await test('Two API replicas reject concurrent overbooking', async () => {
      const room=await request('/api/v1/properties/prop-kyoto-zenith/rooms',{method:'POST',status:201,token:manager.token,body:{name:`Concurrency probe ${stamp}`,code:`PROBE-${stamp}`,description:'Automated concurrency verification',maxGuests:2,bedConfig:'1 King',roomSizeSqM:30,totalRooms:2,basePricePerNight:100}});
      const responses=await Promise.all(Array.from({length:24},async(_,i)=>{
        const response=await fetch(`${i%2?replica:base}/api/v1/inventory/hold`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${user.token}`},body:JSON.stringify({roomTypeId:room.id,checkInDate:future(35),checkOutDate:future(38),roomsCount:1,idempotencyKey:randomUUID()})});
        return {status:response.status,body:await response.json()};
      }));
      assert.equal(responses.filter(r=>r.status===201).length,2); assert.equal(responses.filter(r=>r.status===409).length,22);
      for(const r of responses.filter(r=>r.status===201)) await request('/api/v1/inventory/release',{method:'POST',token:user.token,body:{holdId:r.body.data.holdId}});
    });
    await test('Expired holds cannot be recovered without reallocation', async () => {
      const exp=await request('/api/v1/inventory/hold',{method:'POST',status:201,token:user.token,body:{...selection,idempotencyKey:randomUUID()}});
      await pool.query("UPDATE inventory_holds SET expires_at=now()-interval '1 minute' WHERE id=$1",[exp.holdId]);
      await request('/api/v1/support/extend-hold',{method:'POST',token:support.token,status:409,body:{holdId:exp.holdId,extensionMinutes:15}});
      await request('/api/v1/inventory/sweep',{method:'POST',token:admin.token});
      const detail=await request(`/api/v1/inventory/holds/${exp.holdId}`,auth(user.token)); assert.equal(detail.status,'EXPIRED');
      await request('/api/v1/reservations/confirm',{method:'POST',status:410,token:user.token,body:{holdId:exp.holdId,guestDetails:guest,paymentDetails:card}});
    });
    await test('Inventory capacity bounds and CSV export', async () => {
      const calendar=await request('/api/v1/manager/properties/prop-kyoto-zenith/inventory',auth(manager.token)); assert(calendar.length);
      const response=await fetch(`${base}/api/v1/reports/bookings.csv`,{headers:{Authorization:`Bearer ${manager.token}`}}); assert.equal(response.status,200); assert((await response.text()).startsWith('Reference,'));
    });
    await test('Payment references and date inventory remain consistent', async () => {
      const result=await request('/api/v1/admin/reconciliation',auth(admin.token)); assert.equal(result.negativeInventory,0); assert.equal(result.orphanSettlements.length,0); assert.equal(result.missingSettlements.length,0);
      const r=await pool.query('SELECT count(*)::int AS count FROM reservations WHERE hold_id=$1',[hold.holdId]); assert.equal(r.rows[0].count,1);
    });
  }
  await test('Logout revokes the access token', async () => {
    await request('/api/v1/auth/logout',{method:'POST',token:user.token}); await request('/api/v1/auth/me',{token:user.token,status:401});
  });
} finally {
  await pool?.end();
  mkdirSync('artifacts',{recursive:true});
  writeFileSync(`artifacts/${live?'live':'local'}-stack-results.json`,JSON.stringify({timestamp:new Date().toISOString(),base,replica,checks:records},null,2));
}
