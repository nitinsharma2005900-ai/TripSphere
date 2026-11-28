import { z } from 'zod';
import { fail } from './config';
export function stayDates(checkIn: string, checkOut: string, allowPast = false) {
  const valid = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;
  if (!valid(checkIn) || !valid(checkOut) || checkOut <= checkIn) fail(400, 'Choose valid check-in and check-out dates.');
  const nights = (Date.parse(checkOut) - Date.parse(checkIn)) / 86400000;
  if (nights > 60) fail(400, 'Stays are limited to 60 nights.');
  if (!allowPast && checkIn < new Date().toISOString().slice(0, 10)) fail(400, 'Check-in cannot be in the past.');
  return nights;
}
export const holdInput = z.object({ roomTypeId: z.string().min(1).max(100), checkInDate: z.string(), checkOutDate: z.string(),
  roomsCount: z.number().int().min(1).max(20).default(1), guestsCount: z.number().int().min(1).max(50).default(2),
  ratePlanId: z.string().max(100).optional(), idempotencyKey: z.string().min(8).max(200).optional(), promoCode: z.string().max(30).optional() });
export const confirmInput = z.object({ holdId: z.string().min(1), idempotencyKey: z.string().min(8).max(200).optional(),
  guestDetails: z.object({ fullName: z.string().trim().min(2).max(150), email: z.string().email().max(255), phone: z.string().min(5).max(40), specialRequests: z.string().max(1500).optional() }),
  paymentDetails: z.object({ cardNumber: z.string().regex(/^[0-9 ]{13,23}$/), cardExpMonth: z.string().regex(/^(0?[1-9]|1[0-2])$/), cardExpYear: z.string().regex(/^20\d{2}$/), cardCvc: z.string().regex(/^\d{3,4}$/) }) });
